import { ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, TipoNotificacao } from '@prisma/client';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { dataParaBanco } from '../common/conversao';
import { PrismaService } from '../prisma/prisma.service';
import { EnviarAvisoDto, ListarNotificacoesDto } from './dto/notificacoes.dto';

const selecaoNotificacao = { id: true, tipo: true, mensagem: true, lida: true, dataEnvio: true, enviadaPor: true } satisfies Prisma.NotificacaoSelect;
type NotificacaoDoBanco = Prisma.NotificacaoGetPayload<{ select: typeof selecaoNotificacao }>;

/** Formato da API. Quem enviou não é exposto: a conta da equipe é única, basta saber se foi manual. */
function notificacaoParaApi({ enviadaPor, ...notificacao }: NotificacaoDoBanco) {
  return { ...notificacao, enviadaPelaEquipe: enviadaPor !== null };
}

/**
 * Notificações (UC06, UC13). As automáticas são criadas pelos outros módulos (coletas,
 * aptidão, mensagens) e pela rotina de lembretes; aqui ficam a consulta da doadora e o aviso
 * manual da equipe para um grupo.
 */
@Injectable()
export class NotificacoesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Notificação automática: enviada_por fica null (regra do modelo relacional). */
  notificar(doadoraId: number, tipo: TipoNotificacao, mensagem: string) {
    return this.prisma.notificacao.create({ data: { doadoraId, tipo, mensagem } });
  }

  /** Doadora: só as próprias, mesmo que mande outro doadoraId. Equipe: todas, ou de uma doadora. */
  async listar(filtros: ListarNotificacoesDto, usuario: UsuarioAutenticado) {
    const where: Prisma.NotificacaoWhereInput = {
      doadoraId: usuario.perfil === 'doadora' ? usuario.id : filtros.doadoraId,
      tipo: filtros.tipo,
      lida: filtros.lida,
    };
    const [itens, total] = await Promise.all([
      this.prisma.notificacao.findMany({
        where,
        select: selecaoNotificacao,
        orderBy: [{ dataEnvio: 'desc' }, { id: 'desc' }],
        skip: (filtros.page - 1) * filtros.pageSize,
        take: filtros.pageSize,
      }),
      this.prisma.notificacao.count({ where }),
    ]);
    return { itens: itens.map(notificacaoParaApi), total };
  }

  async marcarLida(id: number, doadora: UsuarioAutenticado) {
    const notificacao = await this.prisma.notificacao.findUnique({ where: { id }, select: { doadoraId: true } });
    if (!notificacao) throw new NotFoundException('Notificação não encontrada.');
    // A dona só é conhecida depois de buscar o registro (como nos documentos).
    if (notificacao.doadoraId !== doadora.id) throw new ForbiddenException('Você só pode acessar as suas próprias notificações.');

    const atualizada = await this.prisma.notificacao.update({ where: { id }, data: { lida: true }, select: selecaoNotificacao });
    return notificacaoParaApi(atualizada);
  }

  async marcarTodasLidas(doadora: UsuarioAutenticado) {
    const { count } = await this.prisma.notificacao.updateMany({ where: { doadoraId: doadora.id, lida: false }, data: { lida: true } });
    return { marcadas: count };
  }

  /**
   * RF18/UC13: aviso da equipe para um grupo. Vira uma notificação "manual" para cada doadora,
   * com enviada_por preenchido. "aptas": todas as ativas e aptas. "coleta_no_dia": quem tem
   * coleta agendada no dia, inclusive a doadora liberada com exames a atualizar (o agendamento
   * já passou pela regra de quem pode ter visita).
   */
  async enviarAviso(dto: EnviarAvisoDto, equipe: UsuarioAutenticado) {
    const where: Prisma.DoadoraWhereInput = {
      statusCadastro: 'ativo',
      statusAptidao: dto.grupo === 'aptas' ? 'apta' : undefined,
      bairro: dto.bairro ? { contains: dto.bairro, mode: 'insensitive' } : undefined,
      coletas: dto.grupo === 'coleta_no_dia' ? { some: { statusColeta: 'agendada', dataAgendada: dataParaBanco(dto.data!) } } : undefined,
    };
    const destinatarias = await this.prisma.doadora.findMany({ where, select: { id: true } });
    if (destinatarias.length === 0) {
      throw new UnprocessableEntityException('Nenhuma doadora neste grupo. Confira a data e o bairro.');
    }

    const { count } = await this.prisma.notificacao.createMany({
      data: destinatarias.map(({ id }) => ({ doadoraId: id, tipo: 'manual' as const, mensagem: dto.mensagem, enviadaPor: equipe.id })),
    });
    return { enviadas: count };
  }
}
