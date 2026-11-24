import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { garantirAcessoProprio, garantirDoadoraExiste } from '../common/permissoes';
import { PrismaService } from '../prisma/prisma.service';
import { DoadoraApi, doadoraParaApi, historicoParaApi, lactenteParaApi, resumoParaApi, selecaoDoadora, selecaoResumo } from './doadora.mapper';
import { dataParaBanco } from '../common/conversao';
import { diaMes, hojeNoBlh } from '../common/datas';
import { InicioFrascoDto, LiberarColetaDto } from './dto/frasco-e-liberacao.dto';
import { AtualizarDoadoraDto } from './dto/atualizar-doadora.dto';
import { FichaDoadoraDto } from './dto/ficha.dto';
import { HistoricoSaudeDto } from './dto/historico-saude.dto';
import { LactenteDto } from './dto/lactente.dto';
import { ListarDoadorasDto } from './dto/listar-doadoras.dto';
import { GeocodificacaoService } from './geocodificacao.service';

const MENSAGEM_NAO_ENCONTRADA = 'Doadora não encontrada.';
/** Validade do código de acesso (decisão da autora em 2026-11-24). */
export const HORAS_VALIDADE_CODIGO = 24;
/** Mesmo custo do bcrypt das senhas (AuthService); repetido aqui para não importar o módulo de autenticação. */
const CUSTO_BCRYPT_CODIGO = 10;

// Campos NOT NULL no banco: na edição podem não vir, mas não podem ser apagados.
const CAMPOS_OBRIGATORIOS = {
  nome: 'nome',
  email: 'e-mail',
  cpf: 'CPF',
  dataNascimento: 'data de nascimento',
  aguaEncanada: 'água encanada',
  redeEsgoto: 'rede de esgoto',
  possuiFreezer: 'freezer',
  energiaEletrica: 'energia elétrica',
} as const;

@Injectable()
export class DoadorasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocodificacao: GeocodificacaoService,
  ) {}

  /**
   * Cria usuário e doadora (com histórico de saúde e bebês, se vierem) numa gravação só, que o
   * Prisma faz em transação: se algo falhar, nada fica salvo pela metade.
   * Serve ao autocadastro (com senha ou com Google) e ao cadastro presencial da equipe, UC08 (sem senha).
   * A matrícula fica null até a aprovação; os status iniciais vêm do default do schema.
   */
  async criar(ficha: FichaDoadoraDto, senhaHash: string | null, googleSub: string | null = null): Promise<number> {
    await this.garantirEmailLivre(ficha.email);
    await this.garantirCpfLivre(ficha.cpf);

    const { nome, email, telefone, historicoSaude, lactentes, ...dados } = ficha;

    // RF26: distância até o BLH. Fica fora da transação por ser uma chamada externa.
    const distanciaKmBlh = await this.geocodificacao.calcularDistanciaKm(dados);

    const usuario = await this.prisma.usuario.create({
      data: {
        nome,
        email,
        telefone: telefone ?? null,
        senhaHash,
        googleSub,
        tipo: 'doadora',
        doadora: {
          create: {
            ...this.dadosDoadoraParaBanco(dados),
            cpf: dados.cpf,
            dataNascimento: dataParaBanco(dados.dataNascimento) as Date,
            aguaEncanada: dados.aguaEncanada,
            redeEsgoto: dados.redeEsgoto,
            possuiFreezer: dados.possuiFreezer,
            energiaEletrica: dados.energiaEletrica,
            distanciaKmBlh,
            historicoSaude: historicoSaude ? { create: historicoParaBanco(historicoSaude) } : undefined,
            // (l) => ... porque o map passaria o índice como segundo argumento.
            lactentes: lactentes?.length ? { create: lactentes.map((l) => lactenteParaBanco(l)) } : undefined,
          },
        },
      },
      select: { id: true },
    });

    return usuario.id;
  }

  /** Lista da equipe: busca por nome, bairro ou CPF e filtro pelos dois status. */
  async listar(filtros: ListarDoadorasDto) {
    const where: Prisma.DoadoraWhereInput = {
      statusCadastro: filtros.statusCadastro,
      statusAptidao: filtros.statusAptidao,
    };
    if (filtros.aguardandoKit) {
      // Ativa e apta (ou pendente liberada com exames a atualizar), ainda sem kit entregue (UC09 a UC10).
      delete where.statusAptidao;
      // Em AND: o OR de cima fica livre para a busca por nome/bairro/CPF.
      where.AND = [{ OR: [{ statusAptidao: 'apta' }, { statusAptidao: 'pendente', coletaComExamesAAtualizar: true }] }];
      where.statusCadastro = 'ativo';
      where.coletas = { none: { tipo: 'entrega_kit', statusColeta: 'realizada' } };
    }

    if (filtros.busca) {
      const digitos = filtros.busca.replace(/\D/g, '');
      where.OR = [
        { usuario: { nome: { contains: filtros.busca, mode: 'insensitive' } } },
        { bairro: { contains: filtros.busca, mode: 'insensitive' } },
        // CPF só entra na busca a partir de 3 dígitos.
        ...(digitos.length >= 3 ? [{ cpf: { startsWith: digitos } }] : []),
      ];
    }

    // Contagem e busca na mesma transação, para o total bater com a página.
    const [total, doadoras] = await this.prisma.$transaction([
      this.prisma.doadora.count({ where }),
      this.prisma.doadora.findMany({
        where,
        select: selecaoResumo,
        orderBy: { usuario: { nome: 'asc' } },
        skip: (filtros.page - 1) * filtros.pageSize,
        take: filtros.pageSize,
      }),
    ]);

    return { itens: doadoras.map(resumoParaApi), total };
  }

  async buscar(id: number, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    garantirAcessoProprio(id, usuario);
    return doadoraParaApi(await this.buscarNoBanco(id));
  }

  /** Edição do cadastro (UC02 pela doadora, UC15 pela equipe). Não altera status nem aptidão. */
  async atualizar(id: number, dto: AtualizarDoadoraDto, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    garantirAcessoProprio(id, usuario);

    // CPF e nascimento identificam a doadora no primeiro acesso, então só a equipe corrige.
    if (usuario.perfil === 'doadora' && (dto.cpf !== undefined || dto.dataNascimento !== undefined)) {
      throw new ForbiddenException('CPF e data de nascimento só podem ser alterados pela equipe do BLH.');
    }

    for (const [campo, rotulo] of Object.entries(CAMPOS_OBRIGATORIOS)) {
      if (dto[campo as keyof AtualizarDoadoraDto] === null) {
        throw new BadRequestException(`O campo "${rotulo}" não pode ficar em branco.`);
      }
    }

    const atual = await this.buscarNoBanco(id);

    if (dto.email !== undefined && dto.email !== atual.usuario.email) await this.garantirEmailLivre(dto.email);
    if (dto.cpf !== undefined && dto.cpf !== atual.cpf) await this.garantirCpfLivre(dto.cpf);

    const { nome, email, telefone, ...dados } = dto;
    const dadosBanco: Prisma.DoadoraUpdateInput = this.dadosDoadoraParaBanco(dados);

    // A data da doação anterior só vale se ela já doou.
    const jaDoou = dados.jaDoouAntes !== undefined ? dados.jaDoouAntes : atual.jaDoouAntes;
    if (jaDoou === false) {
      if (dados.dataDoacaoAnterior) {
        throw new BadRequestException('Só informe a data da doação anterior se já doou antes.');
      }
      dadosBanco.dataDoacaoAnterior = null;
    }

    // RF26: só recalcula a distância se a rua ou a cidade mudaram.
    const novoEndereco = dados.endereco !== undefined ? dados.endereco : atual.endereco;
    const novaCidade = dados.cidade !== undefined ? dados.cidade : atual.cidade;
    if (novoEndereco !== atual.endereco || novaCidade !== atual.cidade) {
      dadosBanco.distanciaKmBlh = await this.geocodificacao.calcularDistanciaKm({
        endereco: novoEndereco,
        cidade: novaCidade,
      });
    }

    const atualizada = await this.prisma.doadora.update({
      where: { id },
      data: {
        ...dadosBanco,
        // Usuário e doadora são atualizados na mesma gravação.
        usuario: { update: { nome, email, telefone } },
      },
      select: selecaoDoadora,
    });
    return doadoraParaApi(atualizada);
  }

  /**
   * Inativa sem excluir (regra: nunca DELETE em doadora); matrícula e histórico continuam no banco.
   * Pode ser pedido pela doadora (RF28) ou feito pela equipe (UC15). Depois disso ela não entra
   * mais no app (verificado no JwtAuthGuard).
   */
  async arquivar(id: number, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    garantirAcessoProprio(id, usuario);
    const atual = await this.buscarNoBanco(id);
    if (atual.statusCadastro === 'arquivado') {
      throw new ConflictException('Este cadastro já está inativo.');
    }
    return this.alterarStatus(id, { statusCadastro: 'arquivado' });
  }

  /**
   * Reativar (UC15, só equipe). O cadastro volta com a mesma matrícula e a aptidão volta para
   * pendente, porque a reativação exige reenviar exames e passar de novo pelo UC09.
   */
  async reativar(id: number): Promise<DoadoraApi> {
    const atual = await this.buscarNoBanco(id);
    if (atual.statusCadastro === 'ativo') {
      throw new ConflictException('Este cadastro já está ativo.');
    }
    return this.alterarStatus(id, { statusCadastro: 'ativo', statusAptidao: 'pendente', coletaComExamesAAtualizar: false });
  }

  /**
   * Validade de 15 dias do leite (decisão da autora em 2026-11-19): depois de receber o kit, a
   * doadora informa o dia em que começou a encher o frasco. O app mostra quantos dias faltam e a
   * rotina diária avisa no 12º dia. A data volta a null quando a coleta de leite é registrada.
   */
  async informarInicioFrasco(id: number, dto: InicioFrascoDto, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    garantirAcessoProprio(id, usuario);
    const atual = await this.buscarNoBanco(id);
    if (atual.statusCadastro === 'arquivado') {
      throw new UnprocessableEntityException('Este cadastro está inativo.');
    }
    const kit = await this.prisma.registroColeta.findFirst({
      where: { coleta: { doadoraId: id, tipo: 'entrega_kit', statusColeta: 'realizada' } },
      orderBy: { dataRealizada: 'asc' },
      select: { dataRealizada: true },
    });
    if (!kit) {
      throw new UnprocessableEntityException('Você poderá informar quando começou a guardar o leite depois de receber o kit de coleta.');
    }
    const data = dataParaBanco(dto.data)!;
    if (kit.dataRealizada && data < hojeNoBlh(kit.dataRealizada)) {
      throw new UnprocessableEntityException(`A data não pode ser antes da entrega do kit (${diaMes(hojeNoBlh(kit.dataRealizada))}).`);
    }
    // Guardar o momento faz a correção da data valer para o aviso dos 15 dias (decisão de 2026-11-23).
    return this.alterarStatus(id, { dataInicioFrasco: data, inicioFrascoInformadoEm: new Date() });
  }

  /**
   * Coleta com exames a atualizar (decisão da autora em 2026-11-19): a equipe libera kit e coleta
   * para uma doadora pendente, por exemplo recém-cadastrada com exames da gestação vencidos. O leite
   * fica esperando: só pode ser aproveitado depois que ela for considerada apta (ColetasService).
   */
  async liberarColeta(id: number, dto: LiberarColetaDto): Promise<DoadoraApi> {
    const atual = await this.buscarNoBanco(id);
    if (dto.liberada && (atual.statusCadastro !== 'ativo' || atual.statusAptidao !== 'pendente')) {
      throw new UnprocessableEntityException('Só é possível liberar a coleta para doadoras ativas com aptidão pendente.');
    }
    return this.alterarStatus(id, { coletaComExamesAAtualizar: dto.liberada });
  }

  /**
   * Código de acesso (decisão da autora em 2026-11-24): a equipe gera um código de 6 números, de uso
   * único e válido por 24 horas, para a doadora criar a senha no primeiro acesso ou redefinir uma
   * senha esquecida. O código sai da API só agora, uma vez; no banco fica apenas o hash. Gerar de
   * novo substitui o anterior. A senha atual continua valendo até ela usar o código.
   */
  async gerarCodigoAcesso(id: number): Promise<{ codigo: string; validoAte: string }> {
    const atual = await this.buscarNoBanco(id);
    if (atual.usuario.googleSub) {
      throw new UnprocessableEntityException('Esta doadora entra com a conta Google e não usa senha. Oriente-a a tocar em "Entrar com Google".');
    }
    if (atual.statusCadastro === 'arquivado') {
      throw new UnprocessableEntityException('O cadastro desta doadora está arquivado. Reative o cadastro antes de gerar um código de acesso.');
    }
    // randomInt usa o gerador criptográfico do Node (imprevisível), não o Math.random.
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const validoAte = new Date(Date.now() + HORAS_VALIDADE_CODIGO * 60 * 60 * 1000);
    await this.prisma.doadora.update({
      where: { id },
      data: { codigoAcessoHash: await bcrypt.hash(codigo, CUSTO_BCRYPT_CODIGO), codigoAcessoExpiraEm: validoAte },
    });
    return { codigo, validoAte: validoAte.toISOString() };
  }

  // ---------------------------------------------------------------------------
  // Histórico de saúde (rota própria por ser dado sensível)
  // ---------------------------------------------------------------------------

  /** null = ainda não preenchido. */
  async buscarHistorico(id: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(id, usuario);
    await garantirDoadoraExiste(this.prisma, id);
    const historico = await this.prisma.historicoSaude.findUnique({ where: { doadoraId: id } });
    return historico ? historicoParaApi(historico) : null;
  }

  /** PUT: substitui o histórico inteiro (ou cria). O app sempre envia a ficha completa. */
  async salvarHistorico(id: number, dto: HistoricoSaudeDto, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(id, usuario);
    await garantirDoadoraExiste(this.prisma, id);
    const dados = historicoParaBanco(dto);
    const historico = await this.prisma.historicoSaude.upsert({
      where: { doadoraId: id },
      create: { ...dados, doadoraId: id },
      update: dados,
    });
    return historicoParaApi(historico);
  }

  // ---------------------------------------------------------------------------
  // Lactentes
  // ---------------------------------------------------------------------------

  async listarLactentes(id: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(id, usuario);
    await garantirDoadoraExiste(this.prisma, id);
    const lactentes = await this.prisma.lactente.findMany({ where: { doadoraId: id }, orderBy: { id: 'asc' } });
    return lactentes.map(lactenteParaApi);
  }

  async adicionarLactente(id: number, dto: LactenteDto, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(id, usuario);
    await garantirDoadoraExiste(this.prisma, id);
    const lactente = await this.prisma.lactente.create({ data: { ...lactenteParaBanco(dto), doadoraId: id } });
    return lactenteParaApi(lactente);
  }

  async atualizarLactente(id: number, lactenteId: number, dto: LactenteDto, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(id, usuario);
    // Filtra também pela doadora, para não ser possível editar o bebê de outra trocando o id na URL.
    const existe = await this.prisma.lactente.findFirst({ where: { id: lactenteId, doadoraId: id }, select: { id: true } });
    if (!existe) throw new NotFoundException('Bebê não encontrado.');

    const lactente = await this.prisma.lactente.update({
      where: { id: lactenteId },
      data: lactenteParaBanco(dto, { manterNaoEnviados: true }),
    });
    return lactenteParaApi(lactente);
  }

  // ---------------------------------------------------------------------------

  private async buscarNoBanco(id: number) {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: selecaoDoadora });
    if (!doadora) throw new NotFoundException(MENSAGEM_NAO_ENCONTRADA);
    return doadora;
  }

  private async alterarStatus(id: number, data: Prisma.DoadoraUpdateInput): Promise<DoadoraApi> {
    const doadora = await this.prisma.doadora.update({ where: { id }, data, select: selecaoDoadora });
    return doadoraParaApi(doadora);
  }

  private async garantirEmailLivre(email: string): Promise<void> {
    const emUso = await this.prisma.usuario.findUnique({ where: { email }, select: { id: true } });
    if (emUso) throw new ConflictException('Este e-mail já está cadastrado.');
  }

  private async garantirCpfLivre(cpf: string): Promise<void> {
    const emUso = await this.prisma.doadora.findUnique({ where: { cpf }, select: { id: true } });
    if (emUso) throw new ConflictException('Este CPF já está cadastrado.');
    // Em cadastros simultâneos, o índice único do banco barra o segundo (vira 409 no filtro de erros).
  }

  /** Campos da ficha no formato do banco (undefined = não alterar). */
  private dadosDoadoraParaBanco(dados: Partial<FichaDoadoraDto>) {
    return {
      cpf: dados.cpf,
      dataNascimento: dataParaBanco(dados.dataNascimento) as Date | undefined,
      nomeMae: dados.nomeMae,
      prontuario: dados.prontuario,
      cns: dados.cns,
      corRaca: dados.corRaca,
      estadoCivil: dados.estadoCivil,
      escolaridade: dados.escolaridade,
      profissao: dados.profissao,
      naturalidade: dados.naturalidade,
      cep: dados.cep,
      endereco: dados.endereco,
      complemento: dados.complemento,
      bairro: dados.bairro,
      cidade: dados.cidade,
      pontoReferencia: dados.pontoReferencia,
      rendaFamiliar: dados.rendaFamiliar,
      aguaEncanada: dados.aguaEncanada,
      redeEsgoto: dados.redeEsgoto,
      possuiFreezer: dados.possuiFreezer,
      energiaEletrica: dados.energiaEletrica,
      jaDoouAntes: dados.jaDoouAntes,
      dataDoacaoAnterior: dados.jaDoouAntes === false ? null : dataParaBanco(dados.dataDoacaoAnterior),
    };
  }
}

/** Histórico para gravar: o que não vier vira null (é um PUT). */
function historicoParaBanco(dto: HistoricoSaudeDto) {
  return {
    tipoParto: dto.tipoParto ?? null,
    dataParto: dataParaBanco(dto.dataParto) ?? null,
    localPreNatal: dto.localPreNatal ?? null,
    numeroConsultasPreNatal: dto.numeroConsultasPreNatal ?? null,
    redePreNatal: dto.redePreNatal ?? null,
    idadeGestacionalParto: dto.idadeGestacionalParto ?? null,
    altura: dto.altura ?? null,
    pesoGestacionalInicial: dto.pesoGestacionalInicial ?? null,
    pesoGestacionalFinal: dto.pesoGestacionalFinal ?? null,
    tabagismo: dto.tabagismo ?? null,
    etilismo: dto.etilismo ?? null,
    drogasIlicitas: dto.drogasIlicitas ?? null,
    medicacaoUso: dto.medicacaoUso ?? null,
    transfusaoSanguinea: dto.transfusaoSanguinea ?? null,
    intercorrenciasGestacao: dto.intercorrenciasGestacao ?? null,
    exameHiv: dto.exameHiv ?? null,
    exameSifilis: dto.exameSifilis ?? null,
    exameHbsag: dto.exameHbsag ?? null,
    exameHtlv: dto.exameHtlv ?? null,
    hemoglobina: dto.hemoglobina ?? null,
    hematocrito: dto.hematocrito ?? null,
    testeRapidoCo: dto.testeRapidoCo ?? null,
    ftaAbs: dto.ftaAbs ?? null,
    motivoBusca: dto.motivoBusca ?? null,
    declaraLeiteExcedente: dto.declaraLeiteExcedente ?? null,
  };
}

/** Bebê para gravar. Na criação, o que não vier vira null; na edição, o que não vier não muda. */
function lactenteParaBanco(dto: LactenteDto, { manterNaoEnviados = false } = {}) {
  const valor = <T>(v: T | undefined) => (v === undefined && !manterNaoEnviados ? null : v);
  return {
    nome: valor(dto.nome),
    dataNascimento: valor(dataParaBanco(dto.dataNascimento)),
    sexo: valor(dto.sexo),
    idadeGestacional: valor(dto.idadeGestacional),
    pesoNascer: valor(dto.pesoNascer),
    comprimento: valor(dto.comprimento),
    amamentacaoMaterna: valor(dto.amamentacaoMaterna),
    cns: valor(dto.cns),
    po: valor(dto.po),
  };
}
