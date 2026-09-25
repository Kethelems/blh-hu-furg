import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { PrismaService } from '../prisma/prisma.service';
import {
  DoadoraApi,
  dataParaBanco,
  doadoraParaApi,
  historicoParaApi,
  lactenteParaApi,
  resumoParaApi,
  selecaoDoadora,
  selecaoResumo,
} from './doadora.mapper';
import { AtualizarDoadoraDto } from './dto/atualizar-doadora.dto';
import { FichaDoadoraDto } from './dto/ficha.dto';
import { HistoricoSaudeDto } from './dto/historico-saude.dto';
import { LactenteDto } from './dto/lactente.dto';
import { ListarDoadorasDto } from './dto/listar-doadoras.dto';
import { GeocodificacaoService } from './geocodificacao.service';

export const MENSAGEM_SO_PROPRIO_CADASTRO = 'Você só pode acessar o seu próprio cadastro.';
const MENSAGEM_NAO_ENCONTRADA = 'Doadora não encontrada.';

// Campos NN no modelo relacional: na edição podem ser omitidos (não mudam), mas não apagados.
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
   * Cria usuario + doadora (+ histórico de saúde e lactentes, se vierem) numa gravação só.
   * O Prisma executa todos os INSERTs numa transação: se um falhar, nenhum fica gravado,
   * então não sobra cadastro pela metade.
   *
   * Usado pelas duas portas de entrada da mesma ficha (como no protótipo):
   * - autocadastro da doadora (POST /auth/cadastro): com senha;
   * - cadastro presencial pela equipe (POST /doadoras, UC08): sem senha (senhaHash null).
   *
   * matricula e status não são preenchidos: matricula fica null até a equipe aprovar (RN),
   * e os status iniciais (pendente/ativo) vêm do @default do schema.
   */
  async criar(ficha: FichaDoadoraDto, senhaHash: string | null): Promise<number> {
    await this.garantirEmailLivre(ficha.email);
    await this.garantirCpfLivre(ficha.cpf);

    const { nome, email, telefone, historicoSaude, lactentes, ...dados } = ficha;

    // RF26: distância calculada na gravação do endereço (fora da transação, é chamada de rede).
    const distanciaKmBlh = await this.geocodificacao.calcularDistanciaKm(dados);

    const usuario = await this.prisma.usuario.create({
      data: {
        nome,
        email,
        telefone: telefone ?? null,
        senhaHash,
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
            // (l) => ... e não .map(lactenteParaBanco): o map passaria o índice como 2º argumento.
            lactentes: lactentes?.length ? { create: lactentes.map((l) => lactenteParaBanco(l)) } : undefined,
          },
        },
      },
      select: { id: true },
    });

    return usuario.id;
  }

  /** Listagem da equipe, com busca por nome/bairro/CPF e filtro pelos dois status (separados). */
  async listar(filtros: ListarDoadorasDto) {
    const where: Prisma.DoadoraWhereInput = {
      statusCadastro: filtros.statusCadastro,
      statusAptidao: filtros.statusAptidao,
    };

    if (filtros.busca) {
      const digitos = filtros.busca.replace(/\D/g, '');
      where.OR = [
        { usuario: { nome: { contains: filtros.busca, mode: 'insensitive' } } },
        { bairro: { contains: filtros.busca, mode: 'insensitive' } },
        // CPF só entra na busca com 3+ dígitos, para "1" não trazer metade do cadastro.
        ...(digitos.length >= 3 ? [{ cpf: { startsWith: digitos } }] : []),
      ];
    }

    // count e findMany na mesma transação: o total bate com a página, mesmo com cadastros entrando.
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
    this.garantirAcessoProprio(id, usuario);
    return doadoraParaApi(await this.buscarNoBanco(id));
  }

  /**
   * Edição do cadastro (UC02 pela doadora, UC15 pela equipe). Não mexe em status nem dispara
   * nova validação de aptidão (UC15: edição não passa pelo UC09).
   */
  async atualizar(id: number, dto: AtualizarDoadoraDto, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    this.garantirAcessoProprio(id, usuario);

    // CPF e data de nascimento identificam a pessoa (e são usados no "Primeiro acesso").
    // A doadora não pode trocá-los sozinha; correção de digitação é feita pela equipe.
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

    // Data da doação anterior só faz sentido se ela já doou (coerência com o que está no banco).
    const jaDoou = dados.jaDoouAntes !== undefined ? dados.jaDoouAntes : atual.jaDoouAntes;
    if (jaDoou === false) {
      if (dados.dataDoacaoAnterior) {
        throw new BadRequestException('Só informe a data da doação anterior se já doou antes.');
      }
      dadosBanco.dataDoacaoAnterior = null;
    }

    // RF26: a busca de coordenadas usa rua + cidade. Só recalcula se um dos dois mudou.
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
        // usuario (nome/e-mail/telefone) e doadora na mesma gravação: nunca fica meio atualizado.
        usuario: { update: { nome, email, telefone } },
      },
      select: selecaoDoadora,
    });
    return doadoraParaApi(atualizada);
  }

  /**
   * Arquivar = inativar sem excluir (regra: nunca DELETE em doadora). Matrícula, ficha e
   * histórico continuam no banco. Pode ser pedido pela própria doadora ("não quero mais ser
   * doadora", RF28) ou feito pela equipe (UC15).
   * Depois disso, a doadora não acessa mais o app (checado no JwtAuthGuard).
   */
  async arquivar(id: number, usuario: UsuarioAutenticado): Promise<DoadoraApi> {
    this.garantirAcessoProprio(id, usuario);
    const atual = await this.buscarNoBanco(id);
    if (atual.statusCadastro === 'arquivado') {
      throw new ConflictException('Este cadastro já está inativo.');
    }
    return this.alterarStatus(id, { statusCadastro: 'arquivado' });
  }

  /**
   * Reativar (UC15, só equipe): o cadastro volta a ficar ativo com a MESMA matrícula, e a
   * aptidão volta para "pendente" porque a reativação exige reenviar exames atualizados e
   * passar por nova validação (UC09). O envio e a análise dos exames ficam no módulo de Documentos.
   *
   * Os dois status mudam juntos aqui por motivos diferentes, e não porque sejam o mesmo dado:
   * statusCadastro porque o cadastro foi retomado; statusAptidao porque os exames antigos não
   * valem para a nova fase de doação.
   */
  async reativar(id: number): Promise<DoadoraApi> {
    const atual = await this.buscarNoBanco(id);
    if (atual.statusCadastro === 'ativo') {
      throw new ConflictException('Este cadastro já está ativo.');
    }
    return this.alterarStatus(id, { statusCadastro: 'ativo', statusAptidao: 'pendente' });
  }

  // ---------------------------------------------------------------------------
  // Histórico de saúde (rota própria: dado sensível, fora do GET do cadastro)
  // ---------------------------------------------------------------------------

  /** null = ainda não preenchido (estado vazio, não é erro). */
  async buscarHistorico(id: number, usuario: UsuarioAutenticado) {
    this.garantirAcessoProprio(id, usuario);
    await this.garantirQueExiste(id);
    const historico = await this.prisma.historicoSaude.findUnique({ where: { doadoraId: id } });
    return historico ? historicoParaApi(historico) : null;
  }

  /**
   * PUT: substitui o histórico inteiro (cria se ainda não existir). Campo não enviado vira
   * null, porque o formulário do app sempre manda a ficha de saúde completa.
   */
  async salvarHistorico(id: number, dto: HistoricoSaudeDto, usuario: UsuarioAutenticado) {
    this.garantirAcessoProprio(id, usuario);
    await this.garantirQueExiste(id);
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
    this.garantirAcessoProprio(id, usuario);
    await this.garantirQueExiste(id);
    const lactentes = await this.prisma.lactente.findMany({ where: { doadoraId: id }, orderBy: { id: 'asc' } });
    return lactentes.map(lactenteParaApi);
  }

  async adicionarLactente(id: number, dto: LactenteDto, usuario: UsuarioAutenticado) {
    this.garantirAcessoProprio(id, usuario);
    await this.garantirQueExiste(id);
    const lactente = await this.prisma.lactente.create({ data: { ...lactenteParaBanco(dto), doadoraId: id } });
    return lactenteParaApi(lactente);
  }

  async atualizarLactente(id: number, lactenteId: number, dto: LactenteDto, usuario: UsuarioAutenticado) {
    this.garantirAcessoProprio(id, usuario);
    // Busca pelo id do bebê E da doadora: impede editar o bebê de outra doadora trocando só o
    // número do bebê na URL (/doadoras/MEU_ID/lactentes/ID_DE_OUTRA).
    const existe = await this.prisma.lactente.findFirst({ where: { id: lactenteId, doadoraId: id }, select: { id: true } });
    if (!existe) throw new NotFoundException('Bebê não encontrado.');

    const lactente = await this.prisma.lactente.update({
      where: { id: lactenteId },
      data: lactenteParaBanco(dto, { manterNaoEnviados: true }),
    });
    return lactenteParaApi(lactente);
  }

  // ---------------------------------------------------------------------------

  /**
   * Doadora só acessa o próprio cadastro; equipe acessa qualquer um.
   * Vem ANTES de checar se o id existe: assim uma doadora recebe 403 para qualquer id que não
   * seja o dela, e não consegue descobrir quais ids existem comparando 403 com 404.
   */
  private garantirAcessoProprio(id: number, usuario: UsuarioAutenticado): void {
    if (usuario.perfil === 'doadora' && usuario.id !== id) {
      throw new ForbiddenException(MENSAGEM_SO_PROPRIO_CADASTRO);
    }
  }

  private async buscarNoBanco(id: number) {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: selecaoDoadora });
    if (!doadora) throw new NotFoundException(MENSAGEM_NAO_ENCONTRADA);
    return doadora;
  }

  private async garantirQueExiste(id: number): Promise<void> {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: { id: true } });
    if (!doadora) throw new NotFoundException(MENSAGEM_NAO_ENCONTRADA);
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
    // Dois cadastros com o mesmo CPF ao mesmo tempo passariam os dois por aqui; o índice único
    // do banco barra o segundo (P2002), e o HttpExceptionFilter responde 409.
  }

  /** Campos opcionais da ficha → formato do banco (datas em Date; undefined = "não mexer"). */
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

/** Histórico completo para gravar: todo campo não enviado vira null (semântica de PUT). */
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

/**
 * Lactente para gravar. Na criação, campo não enviado vira null. Na edição
 * (manterNaoEnviados), campo não enviado fica undefined, e o Prisma não altera essa coluna.
 */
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
