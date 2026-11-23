import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { LocalColeta, Periodo, Prisma, TipoNotificacao } from '@prisma/client';
import { diaMes, hojeNoBlh, periodoDeHojeJaPassou, quando } from '../common/datas';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { dataParaBanco } from '../common/conversao';
import { garantirAcessoProprio } from '../common/permissoes';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { ColetaApi, coletaParaApi, diaParaMomento, selecaoColeta } from './coleta.mapper';
import { AgendarColetaDto, CriarVisitaDto, ListarColetasDto, RegistrarColetaDto, ResultadoLaboratorioDto, SolicitarColetaDto } from './dto/coletas.dto';
import { CIDADE_COLETA_DOMICILIAR, regraDaRota, violacaoRn01 } from './rotas';

// Endereço da doadora, copiado para a coleta no momento do pedido.
const selecaoEnderecoDoadora = {
  statusAptidao: true,
  statusCadastro: true,
  coletaComExamesAAtualizar: true,
  endereco: true,
  complemento: true,
  bairro: true,
  cidade: true,
} satisfies Prisma.DoadoraSelect;
const MENSAGEM_COLETA_EM_ABERTO = 'Você já tem uma coleta em aberto. Aguarde o agendamento ou fale com a equipe do BLH para alterá-la.';

type DoadoraParaColeta = Prisma.DoadoraGetPayload<{ select: typeof selecaoEnderecoDoadora }>;

@Injectable()
export class ColetasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  /**
   * UC04: a doadora informa que tem leite. Só vale depois da aptidão (UC09) e da entrega do kit
   * (UC10). A coleta nasce como "solicitada", sem data; quem agenda é a equipe (RN01).
   */
  async solicitar(dto: SolicitarColetaDto, doadora: UsuarioAutenticado): Promise<ColetaApi> {
    // As três consultas são independentes e vão juntas; a ordem das verificações define o erro.
    const [cadastro, kitEntregue, emAberto] = await Promise.all([
      this.buscarDoadora(doadora.id),
      this.prisma.coleta.findFirst({ where: { doadoraId: doadora.id, tipo: 'entrega_kit', statusColeta: 'realizada' }, select: { id: true } }),
      this.prisma.coleta.findFirst({
        where: { doadoraId: doadora.id, tipo: 'coleta_leite', statusColeta: { in: ['solicitada', 'agendada'] } },
        select: { id: true },
      }),
    ]);
    if (!podeTerVisita(cadastro)) {
      throw new UnprocessableEntityException('Você poderá informar disponibilidade de leite depois que a equipe do BLH validar seus exames.');
    }
    if (!kitEntregue) {
      throw new UnprocessableEntityException('Você poderá informar disponibilidade de leite depois de receber o kit de coleta.');
    }
    // Um pedido em aberto por vez, para não haver pedidos duplicados.
    if (emAberto) throw new ConflictException(MENSAGEM_COLETA_EM_ABERTO);

    const local = this.localDaColeta(dto.localColeta, dto.postoSelecionado, cadastro, 'doadora');
    const coleta = await this.prisma.$transaction(async (tx) => {
      // Trava a linha da doadora até o fim da transação e confere de novo: dois toques quase ao
      // mesmo tempo passam um de cada vez, e o segundo já encontra o primeiro pedido (409).
      await tx.$queryRaw`SELECT id FROM doadora WHERE id = ${doadora.id} FOR UPDATE`;
      const jaPediu = await tx.coleta.findFirst({
        where: { doadoraId: doadora.id, tipo: 'coleta_leite', statusColeta: { in: ['solicitada', 'agendada'] } },
        select: { id: true },
      });
      if (jaPediu) throw new ConflictException(MENSAGEM_COLETA_EM_ABERTO);

      return tx.coleta.create({
        data: {
          doadoraId: doadora.id,
          tipo: 'coleta_leite',
          ...local,
          quantidadeFrascos: dto.quantidadeFrascos,
          observacoes: dto.observacoes ?? null,
          statusColeta: 'solicitada',
        },
        select: selecaoColeta,
      });
    });
    return coletaParaApi(coleta);
  }

  /**
   * Rota da coleta em casa pelo bairro do cadastro (mesma regra RN01 do agendamento), para o app
   * mostrar quando a equipe passa. Se ela não pode receber em casa, devolve o motivo.
   */
  async rotaDaDoadora(doadora: UsuarioAutenticado) {
    const cadastro = await this.buscarDoadora(doadora.id);
    if (cadastro.cidade !== CIDADE_COLETA_DOMICILIAR) {
      return { domiciliar: null, bairro: cadastro.bairro, motivo: 'A coleta em casa é feita só em Rio Grande. Escolha um posto para entregar o leite.' };
    }
    if (!cadastro.endereco || !cadastro.bairro) {
      return { domiciliar: null, bairro: cadastro.bairro, motivo: 'Complete o endereço e o bairro em "Meu cadastro" para pedir coleta em casa.' };
    }
    return { domiciliar: regraDaRota({ localColeta: 'domiciliar', postoSelecionado: null, bairro: cadastro.bairro }), bairro: cadastro.bairro, motivo: null };
  }

  /** UC10: a equipe agenda uma visita sem pedido da doadora, como a entrega do kit. */
  async criarVisita(doadoraId: number, dto: CriarVisitaDto): Promise<ColetaApi> {
    const cadastro = await this.buscarDoadora(doadoraId);
    this.garantirPodeAgendar(cadastro);
    if (dto.tipo === 'entrega_kit' && dto.quantidadeFrascos) {
      throw new BadRequestException('A quantidade de frascos só é informada em coleta de leite.');
    }

    // Coleta de leite só depois da entrega do kit, como no pedido da doadora (decisão da autora em 2026-11-23).
    if (dto.tipo === 'coleta_leite') {
      const kitEntregue = await this.prisma.coleta.findFirst({
        where: { doadoraId, tipo: 'entrega_kit', statusColeta: 'realizada' },
        select: { id: true },
      });
      if (!kitEntregue) {
        throw new UnprocessableEntityException('Esta doadora ainda não recebeu o kit de coleta. Agende antes a entrega do kit.');
      }
    }

    const local = this.localDaColeta(dto.localColeta, dto.postoSelecionado, cadastro, 'equipe');
    const { data: dataAgendada, foraDaRota } = this.dataDoAgendamento(dto.dataAgendada, dto.periodo, regraDaRota(local), dto.motivoForaDaRota);

    const coleta = await this.prisma.$transaction(async (tx) => {
      // Uma visita de cada tipo em aberto por doadora (decisão da autora em 2026-11-23). A trava
      // na linha da doadora faz dois cliques quase juntos passarem um de cada vez: o segundo já
      // encontra a primeira visita (409), como no pedido da doadora.
      await tx.$queryRaw`SELECT id FROM doadora WHERE id = ${doadoraId} FOR UPDATE`;
      const emAberto = await tx.coleta.findFirst({
        where: { doadoraId, tipo: dto.tipo, statusColeta: { in: ['solicitada', 'agendada'] } },
        select: { id: true },
      });
      if (emAberto) {
        throw new ConflictException(
          dto.tipo === 'entrega_kit'
            ? 'Esta doadora já tem uma entrega de kit em aberto. Remarque essa visita em vez de criar outra.'
            : 'Esta doadora já tem uma coleta de leite em aberto. Agende ou remarque essa coleta em vez de criar outra.',
        );
      }

      const criada = await tx.coleta.create({
        data: {
          doadoraId,
          tipo: dto.tipo,
          ...local,
          quantidadeFrascos: dto.quantidadeFrascos ?? null,
          dataAgendada,
          periodo: dto.periodo,
          motivoForaDaRota: foraDaRota,
          statusColeta: 'agendada',
        },
        select: selecaoColeta,
      });
      await tx.notificacao.create({
        data: {
          doadoraId,
          tipo: 'confirmacao',
          mensagem: comRecado(comForaDaRota(`${nomeDaVisita(dto.tipo)} agendada para ${quando(dataAgendada, dto.periodo)}.`, foraDaRota), dto.recado),
        },
      });
      return criada;
    });
    return coletaParaApi(coleta);
  }

  /**
   * UC11: a equipe vê todas, com filtros, na ordem da rota (dia, período, bairro).
   * A doadora vê só as dela, das mais recentes para as mais antigas.
   */
  async listar(filtros: ListarColetasDto, usuario: UsuarioAutenticado) {
    const ehDoadora = usuario.perfil === 'doadora';
    const where: Prisma.ColetaWhereInput = {
      // A doadora vê só as dela, mesmo que envie outro doadoraId.
      doadoraId: ehDoadora ? usuario.id : filtros.doadoraId,
      statusColeta: filtros.statusColeta,
      tipo: filtros.tipo,
      bairro: filtros.bairro ? { contains: filtros.bairro, mode: 'insensitive' } : undefined,
      registroColeta: filtros.resultadoLaboratorio ? { resultadoLaboratorio: filtros.resultadoLaboratorio } : undefined,
    };
    if (filtros.dataInicio || filtros.dataFim) {
      where.dataAgendada = { gte: dataParaBanco(filtros.dataInicio) ?? undefined, lte: dataParaBanco(filtros.dataFim) ?? undefined };
    }

    const orderBy: Prisma.ColetaOrderByWithRelationInput[] = ehDoadora
      ? [{ criadoEm: 'desc' }]
      : // Pedidos sem data primeiro; depois, a ordem da rota.
        [{ dataAgendada: { sort: 'asc', nulls: 'first' } }, { periodo: 'asc' }, { bairro: 'asc' }, { criadoEm: 'asc' }];

    const [total, coletas] = await this.prisma.$transaction([
      this.prisma.coleta.count({ where }),
      this.prisma.coleta.findMany({
        where,
        select: selecaoColeta,
        orderBy,
        skip: (filtros.page - 1) * filtros.pageSize,
        take: filtros.pageSize,
      }),
    ]);
    return { itens: coletas.map(coletaParaApi), total };
  }

  async buscar(id: number, usuario: UsuarioAutenticado): Promise<ColetaApi> {
    const coleta = await this.prisma.coleta.findUnique({ where: { id }, select: selecaoColeta });
    if (!coleta) throw new NotFoundException('Coleta não encontrada.');
    garantirAcessoProprio(coleta.doadoraId, usuario, 'Você só pode acessar as suas próprias coletas.');
    return coletaParaApi(coleta);
  }

  /** UC10: agendar ou remarcar. Fora da rota do bairro (RN01) é 422: o dado é válido, a regra é que não permite. */
  async agendar(id: number, dto: AgendarColetaDto): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'cancelada') {
      throw new ConflictException('Esta coleta foi cancelada e não pode ser agendada. Se a doadora ainda tiver leite, agende uma nova visita.');
    }
    if (coleta.statusColeta === 'realizada') {
      throw new ConflictException('Esta coleta já foi realizada.');
    }
    this.garantirPodeAgendar(await this.buscarDoadora(coleta.doadoraId));

    const { data: dataAgendada, foraDaRota } = this.dataDoAgendamento(dto.dataAgendada, dto.periodo, regraDaRota(coleta), dto.motivoForaDaRota);
    const reagendamento = coleta.statusColeta === 'agendada';

    const [atualizada] = await this.prisma.$transaction([
      this.prisma.coleta.update({
        where: { id },
        data: {
          dataAgendada,
          periodo: dto.periodo,
          statusColeta: 'agendada',
          // Remarcar dentro da rota limpa o motivo de uma exceção anterior.
          motivoForaDaRota: foraDaRota,
          // Reagendada: o pedido de outra data foi atendido.
          pediuOutraDataEm: null,
          // Data nova: a confirmação da data anterior não vale para esta.
          confirmadaEm: null,
          // A observação da doadora no pedido fica como está; o recado da equipe vai na notificação.
        },
        select: selecaoColeta,
      }),
      this.notificacoes.notificar(
        coleta.doadoraId,
        'confirmacao',
        comRecado(comForaDaRota(`${nomeDaVisita(coleta.tipo)} ${reagendamento ? 'remarcada' : 'agendada'} para ${quando(dataAgendada, dto.periodo)}.`, foraDaRota), dto.recado),
      ),
    ]);
    return coletaParaApi(atualizada);
  }

  /** UC10: cancelar. A coleta não é apagada, fica no histórico como cancelada. */
  async cancelar(id: number): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'cancelada') throw new ConflictException('Esta coleta já está cancelada.');
    if (coleta.statusColeta === 'realizada') throw new ConflictException('Esta coleta já foi realizada e não pode ser cancelada.');

    const texto = coleta.dataAgendada && coleta.periodo
      ? `${nomeDaVisita(coleta.tipo)} de ${quando(coleta.dataAgendada, coleta.periodo)} foi cancelada.`
      : 'Seu pedido de coleta foi cancelado.';

    const [atualizada] = await this.prisma.$transaction([
      this.prisma.coleta.update({ where: { id }, data: { statusColeta: 'cancelada' }, select: selecaoColeta }),
      this.notificacoes.notificar(coleta.doadoraId, 'cancelamento', `${texto} Em caso de dúvida, fale com a equipe do BLH.`),
    ]);
    return coletaParaApi(atualizada);
  }

  /**
   * A doadora avisa que não pode receber a equipe na data marcada: a coleta volta para "solicitada",
   * sem data, e a equipe remarca. Não cancela, porque coleta cancelada não pode ser remarcada e ela
   * teria que informar o leite de novo. Sem data, os lembretes também deixam de sair.
   * Vale para a coleta de leite e, desde 2026-11-18 (decisão da autora), também para a entrega do
   * kit: a visita volta para "solicitada" e a equipe remarca pela mesma tela.
   */
  async pedirOutraData(id: number, doadora: UsuarioAutenticado): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    garantirAcessoProprio(coleta.doadoraId, doadora, 'Você só pode alterar as suas próprias coletas.');
    if (coleta.statusColeta !== 'agendada') throw new ConflictException('Esta visita não está agendada, então não dá para pedir outra data.');

    const atualizada = await this.prisma.coleta.update({
      where: { id },
      // Se ela tinha confirmado antes, a confirmação deixa de valer.
      // pediuOutraDataEm: a equipe vê "Pediu outra data" na agenda até reagendar.
      data: { statusColeta: 'solicitada', dataAgendada: null, periodo: null, confirmadaEm: null, motivoForaDaRota: null, pediuOutraDataEm: new Date() },
      select: selecaoColeta,
    });
    return coletaParaApi(atualizada);
  }

  /**
   * "Posso nesse dia" (decisão da autora em 2026-11-18): a doadora confirma a visita agendada, e a
   * equipe vê que ela confirmou. É opcional: quem não confirma continua agendada. Depois de
   * confirmar, ela ainda pode avisar que não pode (pedirOutraData), o que desfaz a confirmação.
   */
  async confirmar(id: number, doadora: UsuarioAutenticado): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    garantirAcessoProprio(coleta.doadoraId, doadora, 'Você só pode alterar as suas próprias coletas.');
    if (coleta.statusColeta !== 'agendada') throw new ConflictException('Esta visita não está agendada, então não há o que confirmar.');

    const atualizada = await this.prisma.coleta.update({ where: { id }, data: { confirmadaEm: new Date() }, select: selecaoColeta });
    return coletaParaApi(atualizada);
  }

  /**
   * UC12: cria o registro_coleta e marca a coleta como realizada, na mesma transação.
   * Coleta de leite exige volume, frasco e conformidade, e o resultado do laboratório começa
   * como "aguardando" (UC17). Entrega de kit não tem dados de leite.
   */
  async registrar(id: number, dto: RegistrarColetaDto): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'solicitada') throw new ConflictException('Agende a coleta antes de registrá-la.');
    if (coleta.statusColeta === 'realizada') throw new ConflictException('Esta coleta já foi registrada.');
    if (coleta.statusColeta === 'cancelada') throw new ConflictException('Esta coleta foi cancelada e não pode ser registrada.');

    // A visita não pode ter acontecido antes de ser pedida (decisão da autora em 2026-11-23): uma
    // data muito antiga mudaria os números de um mês já fechado nos relatórios.
    const diaDoPedido = hojeNoBlh(coleta.criadoEm);
    if (dataParaBanco(dto.dataRealizada)! < diaDoPedido) {
      throw new BadRequestException(`A data da coleta não pode ser anterior ao dia em que a visita foi pedida (${diaMes(diaDoPedido)}).`);
    }

    const ehLeite = coleta.tipo === 'coleta_leite';
    if (ehLeite) validarDadosDoLeite(dto);
    else if (temDadosDeLeite(dto)) {
      throw new BadRequestException('Entrega de kit não tem dados de leite: deixe volume, frasco, armazenamento e conformidade em branco.');
    }

    const dadosLeite: Omit<Prisma.RegistroColetaUncheckedCreateInput, 'coletaId'> = ehLeite
      ? {
          dataPrimeiraColeta: dataParaBanco(dto.dataPrimeiraColeta),
          volumeMl: dto.volumeMl,
          numeroFrasco: dto.numeroFrasco,
          tipoFrasco: dto.tipoFrasco,
          freezer: dto.freezer ?? null,
          gaveta: dto.gaveta ?? null,
          numeroCaixa: dto.numeroCaixa ?? null,
          statusConformidade: dto.statusConformidade,
          volumeDescartadoMl: dto.volumeDescartadoMl ?? null,
          resultadoLaboratorio: 'aguardando',
        }
      : {};

    const notificacao: [TipoNotificacao, string] = ehLeite
      ? ['agradecimento', `Recebemos a sua doação de ${formatarVolume(dto.volumeMl!)}. Muito obrigada! O leite vai para os bebês internados depois da pasteurização.`]
      : ['kit_entregue', 'Seu kit de coleta foi entregue! Quando tiver leite para doar, avise pelo aplicativo.'];

    const [, atualizada] = await this.prisma.$transaction([
      this.prisma.registroColeta.create({
        data: { coletaId: id, dataRealizada: diaParaMomento(dto.dataRealizada), observacoes: dto.observacoes ?? null, ...dadosLeite },
      }),
      this.prisma.coleta.update({ where: { id }, data: { statusColeta: 'realizada' }, select: selecaoColeta }),
      this.notificacoes.notificar(coleta.doadoraId, ...notificacao),
      // O frasco foi recolhido: a contagem dos 15 dias recomeça quando ela informar o próximo.
      ...(ehLeite ? [this.prisma.doadora.update({ where: { id: coleta.doadoraId }, data: { dataInicioFrasco: null } })] : []),
    ]);
    return coletaParaApi(atualizada);
  }

  /** UC17: resultado da análise de acidez, registrado dias depois da coleta, em passo separado. */
  async registrarResultado(registroId: number, dto: ResultadoLaboratorioDto): Promise<ColetaApi> {
    const registro = await this.prisma.registroColeta.findUnique({
      where: { id: registroId },
      select: {
        coletaId: true,
        dataRealizada: true,
        resultadoLaboratorio: true,
        statusConformidade: true,
        coleta: { select: { tipo: true, doadoraId: true, doadora: { select: { statusAptidao: true } } } },
      },
    });
    if (!registro) throw new NotFoundException('Registro de coleta não encontrado.');
    if (registro.coleta.tipo !== 'coleta_leite') {
      throw new UnprocessableEntityException('Entrega de kit não tem análise de laboratório.');
    }
    // Descartado na coleta (ex.: sujidade, cabelo) vai fora: nunca vira "aproveitado" (decisão da autora em 2026-11-23).
    if (dto.resultadoLaboratorio === 'aproveitado' && registro.statusConformidade === 'descartado') {
      throw new UnprocessableEntityException('Este frasco foi descartado na coleta e não pode ser aproveitado.');
    }
    // Leite coletado com exames a atualizar (decisão da autora em 2026-11-19): só vai para o bebê
    // depois que a doadora for considerada apta. O descarte continua liberado.
    if (dto.resultadoLaboratorio === 'aproveitado' && registro.coleta.doadora.statusAptidao !== 'apta') {
      throw new UnprocessableEntityException('Este leite só pode ser aproveitado depois que a doadora enviar os exames atualizados e for considerada apta.');
    }
    const dataPasteurizacao = dataParaBanco(dto.dataPasteurizacao)!;
    if (registro.dataRealizada && dataPasteurizacao < hojeNoBlh(registro.dataRealizada)) {
      throw new BadRequestException('A data da pasteurização não pode ser anterior à data da coleta.');
    }

    const operacoes: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.registroColeta.update({ where: { id: registroId }, data: { resultadoLaboratorio: dto.resultadoLaboratorio, dataPasteurizacao } }),
    ];
    // Só avisa a doadora quando o resultado muda.
    if (registro.resultadoLaboratorio !== dto.resultadoLaboratorio) {
      const diaColeta = registro.dataRealizada ? ` em ${diaMes(hojeNoBlh(registro.dataRealizada))}` : '';
      operacoes.push(
        this.notificacoes.notificar(
          registro.coleta.doadoraId,
          'resultado_laboratorio',
          dto.resultadoLaboratorio === 'aproveitado'
            ? `O leite que você doou${diaColeta} foi aprovado na análise do laboratório e vai alimentar bebês internados. Obrigada!`
            : `O leite que você doou${diaColeta} não pôde ser aproveitado após a análise do laboratório. Em caso de dúvida, fale com a equipe do BLH.`,
        ),
      );
    }
    await this.prisma.$transaction(operacoes);

    const coleta = await this.prisma.coleta.findUniqueOrThrow({ where: { id: registro.coletaId }, select: selecaoColeta });
    return coletaParaApi(coleta);
  }

  // ---------------------------------------------------------------------------

  private async buscarDoadora(id: number): Promise<DoadoraParaColeta> {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: selecaoEnderecoDoadora });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');
    return doadora;
  }

  private async buscarParaAlterar(id: number) {
    const coleta = await this.prisma.coleta.findUnique({
      where: { id },
      select: { id: true, doadoraId: true, tipo: true, statusColeta: true, localColeta: true, postoSelecionado: true, bairro: true, dataAgendada: true, periodo: true, criadoEm: true },
    });
    if (!coleta) throw new NotFoundException('Coleta não encontrada.');
    return coleta;
  }

  /** Visita só para doadora ativa e apta, ou pendente com coleta liberada pela equipe. */
  private garantirPodeAgendar(doadora: DoadoraParaColeta): void {
    if (doadora.statusCadastro === 'arquivado') {
      throw new UnprocessableEntityException('O cadastro desta doadora está arquivado. Reative o cadastro antes de agendar.');
    }
    if (!podeTerVisita(doadora)) {
      throw new UnprocessableEntityException('Só é possível agendar visitas para doadoras aptas ou liberadas com exames a atualizar.');
    }
  }

  /**
   * Local da coleta. O endereço é copiado do cadastro (regra de negócio) para que uma mudança
   * de endereço depois não altere o histórico.
   */
  private localDaColeta(localColeta: LocalColeta, postoSelecionado: string | null | undefined, doadora: DoadoraParaColeta, quem: 'doadora' | 'equipe') {
    if (localColeta === 'posto') {
      return { localColeta, postoSelecionado: postoSelecionado!, endereco: null, bairro: null };
    }
    if (postoSelecionado) {
      throw new BadRequestException('O posto só é escolhido quando a entrega é no posto.');
    }
    if (doadora.cidade !== CIDADE_COLETA_DOMICILIAR) {
      throw new UnprocessableEntityException(
        quem === 'doadora'
          ? 'A coleta em casa é feita só em Rio Grande. Escolha um posto para entregar o leite.'
          : 'A coleta domiciliar é feita só em Rio Grande. Para esta doadora, escolha um posto.',
      );
    }
    if (!doadora.endereco || !doadora.bairro) {
      throw new UnprocessableEntityException(
        quem === 'doadora'
          ? 'Complete o endereço e o bairro em "Meu cadastro" antes de pedir coleta em casa.'
          : 'Complete o endereço e o bairro no cadastro da doadora antes de agendar em casa.',
      );
    }
    const endereco = [doadora.endereco, doadora.complemento].filter(Boolean).join(', ').slice(0, 255);
    return { localColeta, postoSelecionado: null, endereco, bairro: doadora.bairro };
  }

  /**
   * Data do agendamento: não pode estar no passado e tem de respeitar a rota (RN01). Exceção
   * (decisão da autora em 2026-11-20): com um motivo (feriado, ponto facultativo...), a equipe agenda
   * fora da rota. foraDaRota = o motivo, só quando o dia realmente está fora; dentro da rota, null.
   */
  private dataDoAgendamento(
    dia: string,
    periodo: Periodo,
    regra: ReturnType<typeof regraDaRota>,
    motivoForaDaRota?: string | null,
  ): { data: Date; foraDaRota: string | null } {
    const data = dataParaBanco(dia)!;
    const hoje = hojeNoBlh();
    if (data < hoje) {
      throw new UnprocessableEntityException('A data do agendamento não pode estar no passado.');
    }
    // Para hoje, o período também não pode ter acabado (decisão da autora em 2026-11-18).
    if (data.getTime() === hoje.getTime() && periodoDeHojeJaPassou(periodo)) {
      throw new UnprocessableEntityException(`Esse período de hoje já passou (${periodo === 'manha' ? 'a manhã vai até 12h' : 'a tarde vai até 17h'}). Escolha outro dia.`);
    }
    const violacao = violacaoRn01(regra, data, periodo);
    if (!violacao) return { data, foraDaRota: null };
    if (!motivoForaDaRota) throw new UnprocessableEntityException(violacao);
    return { data, foraDaRota: motivoForaDaRota };
  }

}

// -----------------------------------------------------------------------------

/** Coleta de leite: campos obrigatórios e coerência entre volume, descarte e datas. */
function validarDadosDoLeite(dto: RegistrarColetaDto): void {
  if (dto.volumeMl == null) throw new BadRequestException('Informe o volume coletado, em ml.');
  if (!dto.numeroFrasco) throw new BadRequestException('Informe o número do frasco.');
  if (!dto.tipoFrasco) throw new BadRequestException('Informe o tipo do frasco (vidro Nescafé, pote de maionese ou saco).');
  if (!dto.statusConformidade) throw new BadRequestException('Informe se o leite está conforme ou foi descartado.');

  if (dto.statusConformidade === 'descartado') {
    if (dto.volumeDescartadoMl == null) throw new BadRequestException('Informe o volume descartado, em ml.');
    if (dto.volumeDescartadoMl > dto.volumeMl) {
      throw new BadRequestException('O volume descartado não pode ser maior que o volume coletado.');
    }
  } else if (dto.volumeDescartadoMl != null) {
    throw new BadRequestException('O volume descartado só é informado quando o leite foi descartado.');
  }

  if (dto.dataPrimeiraColeta && dto.dataPrimeiraColeta > dto.dataRealizada) {
    // No formato AAAA-MM-DD, a ordem alfabética é a ordem das datas.
    throw new BadRequestException('A data da primeira ordenha não pode ser depois da data da coleta.');
  }
}

/**
 * Pode receber kit e ter coleta: apta, ou pendente com a coleta liberada pela equipe porque os
 * exames estão a atualizar (decisão da autora em 2026-11-19). Não apta nunca.
 */
export function podeTerVisita(doadora: Pick<DoadoraParaColeta, 'statusAptidao' | 'coletaComExamesAAtualizar'>): boolean {
  return doadora.statusAptidao === 'apta' || (doadora.statusAptidao === 'pendente' && doadora.coletaComExamesAAtualizar);
}

function temDadosDeLeite(dto: RegistrarColetaDto): boolean {
  const campos = [dto.dataPrimeiraColeta, dto.volumeMl, dto.numeroFrasco, dto.tipoFrasco, dto.freezer, dto.gaveta, dto.numeroCaixa, dto.statusConformidade, dto.volumeDescartadoMl];
  return campos.some((valor) => valor !== undefined && valor !== null);
}

const nomeDaVisita = (tipo: 'coleta_leite' | 'entrega_kit') => (tipo === 'entrega_kit' ? 'Entrega do kit de coleta' : 'Coleta de leite');

/** Aviso de agendamento fora do dia de costume, com o motivo informado pela equipe. */
const comForaDaRota = (texto: string, motivo: string | null) => (motivo ? `${texto} Fora do dia de costume da rota: ${motivo}.` : texto);

/** Confirmação com o recado da equipe, quando houver. */
const comRecado = (texto: string, recado?: string | null) => (recado ? `${texto} Recado da equipe: ${recado}` : texto);

const formatarVolume = (ml: number) => `${String(ml).replace('.', ',')} ml`;
