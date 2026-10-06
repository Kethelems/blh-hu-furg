import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { LocalColeta, Periodo, Prisma, TipoNotificacao } from '@prisma/client';
import { hojeNoBlh } from '../common/datas';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { dataParaBanco } from '../doadoras/doadora.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { ColetaApi, coletaParaApi, diaParaMomento, selecaoColeta } from './coleta.mapper';
import { AgendarColetaDto, CriarVisitaDto, ListarColetasDto, RegistrarColetaDto, ResultadoLaboratorioDto, SolicitarColetaDto } from './dto/coletas.dto';
import { CIDADE_COLETA_DOMICILIAR, regraDaRota, violacaoRn01 } from './rotas';

const DIAS_DA_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const NOME_PERIODO: Record<Periodo, string> = { manha: 'de manhã', tarde: 'à tarde' };

/** Endereço da doadora, lido no momento do pedido para ser COPIADO para a coleta. */
const selecaoEnderecoDoadora = {
  statusAptidao: true,
  statusCadastro: true,
  endereco: true,
  complemento: true,
  bairro: true,
  cidade: true,
} satisfies Prisma.DoadoraSelect;
type DoadoraParaColeta = Prisma.DoadoraGetPayload<{ select: typeof selecaoEnderecoDoadora }>;

@Injectable()
export class ColetasService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Doadora informa que tem leite disponível (UC04). A coleta nasce "solicitada", sem data:
   * quem agenda é a equipe, seguindo a RN01.
   *
   * Só depois da validação de aptidão (UC09) e da entrega do kit (UC10), como diz o UC04.
   */
  async solicitar(dto: SolicitarColetaDto, doadora: UsuarioAutenticado): Promise<ColetaApi> {
    const cadastro = await this.buscarDoadora(doadora.id);
    if (cadastro.statusAptidao !== 'apta') {
      throw new UnprocessableEntityException('Você poderá informar disponibilidade de leite depois que a equipe do BLH validar seus exames.');
    }
    const kitEntregue = await this.prisma.coleta.findFirst({
      where: { doadoraId: doadora.id, tipo: 'entrega_kit', statusColeta: 'realizada' },
      select: { id: true },
    });
    if (!kitEntregue) {
      throw new UnprocessableEntityException('Você poderá informar disponibilidade de leite depois de receber o kit de coleta.');
    }
    // Um pedido em aberto por vez: evita pedido duplicado (toque duplo, ou pedir de novo sem
    // saber que já pediu). Para mudar o pedido, a doadora fala com a equipe.
    const emAberto = await this.prisma.coleta.findFirst({
      where: { doadoraId: doadora.id, tipo: 'coleta_leite', statusColeta: { in: ['solicitada', 'agendada'] } },
      select: { id: true },
    });
    if (emAberto) {
      throw new ConflictException('Você já tem uma coleta em aberto. Aguarde o agendamento ou fale com a equipe do BLH para alterá-la.');
    }

    const local = this.localDaColeta(dto.localColeta, dto.postoSelecionado, cadastro, 'doadora');
    const coleta = await this.prisma.coleta.create({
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
    return coletaParaApi(coleta);
  }

  /**
   * A rota de coleta EM CASA da doadora, a partir do bairro do cadastro, para a tela de informar
   * disponibilidade mostrar "quando a equipe passa" antes de a coleta existir. Usa a mesma regra
   * do agendamento (RN01): o app só exibe, não calcula.
   * Se ela não pode receber em casa (fora de Rio Grande, ou sem bairro), devolve o motivo.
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

  /**
   * Equipe agenda uma visita direto (UC10), sem pedido da doadora: em especial a entrega do
   * kit, que é o que libera a doadora para informar disponibilidade (UC04).
   */
  async criarVisita(doadoraId: number, dto: CriarVisitaDto): Promise<ColetaApi> {
    const cadastro = await this.buscarDoadora(doadoraId);
    this.garantirPodeAgendar(cadastro);
    if (dto.tipo === 'entrega_kit' && dto.quantidadeFrascos) {
      throw new BadRequestException('A quantidade de frascos só é informada em coleta de leite.');
    }

    const local = this.localDaColeta(dto.localColeta, dto.postoSelecionado, cadastro, 'equipe');
    const dataAgendada = this.dataDoAgendamento(dto.dataAgendada, dto.periodo, regraDaRota(local));

    const [coleta] = await this.prisma.$transaction([
      this.prisma.coleta.create({
        data: {
          doadoraId,
          tipo: dto.tipo,
          ...local,
          quantidadeFrascos: dto.quantidadeFrascos ?? null,
          observacoes: dto.observacoes ?? null,
          dataAgendada,
          periodo: dto.periodo,
          statusColeta: 'agendada',
        },
        select: selecaoColeta,
      }),
      this.notificar(doadoraId, 'confirmacao', `${nomeDaVisita(dto.tipo)} agendada para ${quando(dataAgendada, dto.periodo)}.`),
    ]);
    return coletaParaApi(coleta);
  }

  /**
   * Lista de coletas. Equipe: todas, com filtros por situação, tipo, bairro e dia (UC11), na
   * ordem da rota (dia, período, bairro). Doadora: só as dela, das mais recentes para as antigas.
   */
  async listar(filtros: ListarColetasDto, usuario: UsuarioAutenticado) {
    const ehDoadora = usuario.perfil === 'doadora';
    const where: Prisma.ColetaWhereInput = {
      // A doadora vê só as dela, mesmo que mande outro doadoraId no filtro.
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
      : // Pedidos sem data primeiro (precisam ser agendados); depois, a ordem da rota.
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
    if (usuario.perfil === 'doadora' && coleta.doadoraId !== usuario.id) {
      throw new ForbiddenException('Você só pode acessar as suas próprias coletas.');
    }
    return coletaParaApi(coleta);
  }

  /**
   * Agendar ou reagendar (UC10). A data e o período têm de respeitar a rota do bairro (RN01):
   * fora dela é 422, porque o dado é válido, mas a regra de negócio não permite.
   */
  async agendar(id: number, dto: AgendarColetaDto): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'cancelada') {
      throw new ConflictException('Esta coleta foi cancelada e não pode ser agendada. Se a doadora ainda tiver leite, agende uma nova visita.');
    }
    if (coleta.statusColeta === 'realizada') {
      throw new ConflictException('Esta coleta já foi realizada.');
    }
    this.garantirPodeAgendar(await this.buscarDoadora(coleta.doadoraId));

    const dataAgendada = this.dataDoAgendamento(dto.dataAgendada, dto.periodo, regraDaRota(coleta));
    const reagendamento = coleta.statusColeta === 'agendada';

    const [atualizada] = await this.prisma.$transaction([
      this.prisma.coleta.update({
        where: { id },
        data: {
          dataAgendada,
          periodo: dto.periodo,
          statusColeta: 'agendada',
          // Sem observação nova, mantém a que já existe (pode ser a da doadora).
          ...(dto.observacoes ? { observacoes: dto.observacoes } : {}),
        },
        select: selecaoColeta,
      }),
      this.notificar(
        coleta.doadoraId,
        'confirmacao',
        `${nomeDaVisita(coleta.tipo)} ${reagendamento ? 'remarcada' : 'agendada'} para ${quando(dataAgendada, dto.periodo)}.`,
      ),
    ]);
    return coletaParaApi(atualizada);
  }

  /** Cancelar (UC10). Não apaga: a coleta fica no histórico como "cancelada". */
  async cancelar(id: number): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'cancelada') throw new ConflictException('Esta coleta já está cancelada.');
    if (coleta.statusColeta === 'realizada') throw new ConflictException('Esta coleta já foi realizada e não pode ser cancelada.');

    const texto = coleta.dataAgendada && coleta.periodo
      ? `${nomeDaVisita(coleta.tipo)} de ${quando(coleta.dataAgendada, coleta.periodo)} foi cancelada.`
      : 'Seu pedido de coleta foi cancelado.';

    const [atualizada] = await this.prisma.$transaction([
      this.prisma.coleta.update({ where: { id }, data: { statusColeta: 'cancelada' }, select: selecaoColeta }),
      this.notificar(coleta.doadoraId, 'cancelamento', `${texto} Em caso de dúvida, fale com a equipe do BLH.`),
    ]);
    return coletaParaApi(atualizada);
  }

  /**
   * Registrar a coleta realizada (UC12): cria o registro_coleta (um por coleta) e marca a
   * coleta como "realizada", na mesma transação.
   *
   * - coleta_leite: volume, frasco e conformidade são obrigatórios; o resultado do laboratório
   *   começa como "aguardando" e só é preenchido depois (UC17).
   * - entrega_kit: sem dados de leite (regra de negócio). É o registro da entrega do kit que
   *   libera a doadora para informar disponibilidade (UC04).
   */
  async registrar(id: number, dto: RegistrarColetaDto): Promise<ColetaApi> {
    const coleta = await this.buscarParaAlterar(id);
    if (coleta.statusColeta === 'solicitada') throw new ConflictException('Agende a coleta antes de registrá-la.');
    if (coleta.statusColeta === 'realizada') throw new ConflictException('Esta coleta já foi registrada.');
    if (coleta.statusColeta === 'cancelada') throw new ConflictException('Esta coleta foi cancelada e não pode ser registrada.');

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
          numeroAtendimento: dto.numeroAtendimento ?? null,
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
      this.notificar(coleta.doadoraId, ...notificacao),
    ]);
    return coletaParaApi(atualizada);
  }

  /**
   * Resultado da análise de acidez pós-pasteurização (UC17). É um passo separado e posterior
   * ao registro da coleta (regra de negócio): o registro é feito no dia da coleta; o resultado,
   * dias depois.
   */
  async registrarResultado(registroId: number, dto: ResultadoLaboratorioDto): Promise<ColetaApi> {
    const registro = await this.prisma.registroColeta.findUnique({
      where: { id: registroId },
      select: { coletaId: true, dataRealizada: true, resultadoLaboratorio: true, coleta: { select: { tipo: true, doadoraId: true } } },
    });
    if (!registro) throw new NotFoundException('Registro de coleta não encontrado.');
    if (registro.coleta.tipo !== 'coleta_leite') {
      throw new UnprocessableEntityException('Entrega de kit não tem análise de laboratório.');
    }
    const dataPasteurizacao = dataParaBanco(dto.dataPasteurizacao)!;
    if (registro.dataRealizada && dataPasteurizacao < hojeNoBlh(registro.dataRealizada)) {
      throw new BadRequestException('A data da pasteurização não pode ser anterior à data da coleta.');
    }

    const operacoes: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.registroColeta.update({ where: { id: registroId }, data: { resultadoLaboratorio: dto.resultadoLaboratorio, dataPasteurizacao } }),
    ];
    // Avisa a doadora só quando o resultado muda (corrigir a data não gera aviso repetido).
    if (registro.resultadoLaboratorio !== dto.resultadoLaboratorio) {
      const diaColeta = registro.dataRealizada ? ` em ${diaMes(hojeNoBlh(registro.dataRealizada))}` : '';
      operacoes.push(
        this.notificar(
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
      select: { id: true, doadoraId: true, tipo: true, statusColeta: true, localColeta: true, postoSelecionado: true, bairro: true, dataAgendada: true, periodo: true },
    });
    if (!coleta) throw new NotFoundException('Coleta não encontrada.');
    return coleta;
  }

  /** Só se agenda visita para doadora com cadastro ativo e apta. */
  private garantirPodeAgendar(doadora: DoadoraParaColeta): void {
    if (doadora.statusCadastro === 'arquivado') {
      throw new UnprocessableEntityException('O cadastro desta doadora está arquivado. Reative o cadastro antes de agendar.');
    }
    if (doadora.statusAptidao !== 'apta') {
      throw new UnprocessableEntityException('Só é possível agendar visitas para doadoras aptas.');
    }
  }

  /**
   * Onde a coleta acontece, com o endereço COPIADO do cadastro (regra de negócio: a coleta
   * guarda o endereço usado naquele dia, e uma mudança de endereço depois não altera o histórico).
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

  /** Data do agendamento: não pode estar no passado e tem de respeitar a rota (RN01). */
  private dataDoAgendamento(dia: string, periodo: Periodo, regra: ReturnType<typeof regraDaRota>): Date {
    const data = dataParaBanco(dia)!;
    if (data < hojeNoBlh()) {
      throw new UnprocessableEntityException('A data do agendamento não pode estar no passado.');
    }
    const violacao = violacaoRn01(regra, data, periodo);
    if (violacao) throw new UnprocessableEntityException(violacao);
    return data;
  }

  /** Notificação automática para a doadora (enviadaPor fica null: regra de negócio). */
  private notificar(doadoraId: number, tipo: TipoNotificacao, mensagem: string) {
    return this.prisma.notificacao.create({ data: { doadoraId, tipo, mensagem } });
  }
}

// -----------------------------------------------------------------------------

/** Coleta de leite: obrigatórios e coerência entre volume, descarte e datas. */
function validarDadosDoLeite(dto: RegistrarColetaDto): void {
  if (dto.volumeMl == null) throw new BadRequestException('Informe o volume coletado, em ml.');
  if (!dto.numeroFrasco) throw new BadRequestException('Informe o número do frasco.');
  if (!dto.tipoFrasco) throw new BadRequestException('Informe o tipo do frasco (plástico ou vidro).');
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

function temDadosDeLeite(dto: RegistrarColetaDto): boolean {
  const campos = [dto.dataPrimeiraColeta, dto.volumeMl, dto.numeroFrasco, dto.tipoFrasco, dto.numeroAtendimento, dto.freezer, dto.gaveta, dto.numeroCaixa, dto.statusConformidade, dto.volumeDescartadoMl];
  return campos.some((valor) => valor !== undefined && valor !== null);
}

const nomeDaVisita = (tipo: 'coleta_leite' | 'entrega_kit') => (tipo === 'entrega_kit' ? 'Entrega do kit de coleta' : 'Coleta de leite');

const diaMes = (data: Date) => `${String(data.getUTCDate()).padStart(2, '0')}/${String(data.getUTCMonth() + 1).padStart(2, '0')}`;

/** "sexta-feira, 17/10, de manhã" (o período é a única granularidade de horário do sistema). */
const quando = (data: Date, periodo: Periodo) => `${DIAS_DA_SEMANA[data.getUTCDay()]}, ${diaMes(data)}, ${NOME_PERIODO[periodo]}`;

const formatarVolume = (ml: number) => `${String(ml).replace('.', ',')} ml`;
