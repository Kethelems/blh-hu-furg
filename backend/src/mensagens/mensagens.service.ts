import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, Remetente } from '@prisma/client';
import { PaginacaoDto } from '../common/dto/paginacao.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { garantirAcessoProprio } from '../common/permissoes';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnviarMensagemDto } from './dto/mensagens.dto';

/** Quantas mensagens a conversa mostra (as mais recentes). */
export const LIMITE_CONVERSA = 100;

const selecaoMensagem = { id: true, remetente: true, conteudo: true, lida: true, dataEnvio: true } satisfies Prisma.MensagemSelect;

/** Quem é "o outro lado" da conversa: as mensagens dele são as que este usuário lê. */
const remetenteOposto = (usuario: UsuarioAutenticado): Remetente => (usuario.perfil === 'doadora' ? 'equipe' : 'doadora');

/**
 * Chat entre doadora e equipe (UC16). Cada conversa é de uma doadora: a doadora só acessa a dela
 * e a equipe acessa qualquer uma, mas toda mensagem fica sempre ligada à doadora da URL.
 * Sem tempo real: o app busca de novo de tempos em tempos.
 */
@Injectable()
export class MensagensService {
  private readonly logger = new Logger(MensagensService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  /** As últimas mensagens, da mais antiga para a mais nova (ordem de leitura do chat). */
  async listar(doadoraId: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);
    await this.garantirDoadoraExiste(doadoraId);

    const recentes = await this.prisma.mensagem.findMany({
      where: { doadoraId },
      select: selecaoMensagem,
      orderBy: [{ dataEnvio: 'desc' }, { id: 'desc' }],
      take: LIMITE_CONVERSA,
    });
    return recentes.reverse();
  }

  /**
   * RF17 (doadora) e resposta da equipe. A mensagem é gravada primeiro e o aviso à doadora vem
   * depois, fora de transação: se o aviso falhar, a mensagem já está salva e o envio não falha.
   */
  async enviar(doadoraId: number, dto: EnviarMensagemDto, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);
    await this.garantirDoadoraExiste(doadoraId);

    const mensagem = await this.prisma.mensagem.create({
      data: {
        doadoraId,
        // A coluna é obrigatória. Conta da equipe é única (compartilhada), então a doadora fala com ela.
        profissionalBlhId: usuario.perfil === 'equipe' ? usuario.id : await this.contaDaEquipe(),
        remetente: usuario.perfil,
        conteudo: dto.conteudo,
      },
      select: selecaoMensagem,
    });

    // A equipe vê as mensagens novas pelo contador de não lidas; a doadora recebe notificação.
    if (usuario.perfil === 'equipe') {
      try {
        await this.notificacoes.notificar(doadoraId, 'nova_mensagem', 'Você recebeu uma mensagem da equipe do BLH.');
      } catch (erro) {
        // Só ids no log: o conteúdo da conversa pode ter dado de saúde.
        this.logger.warn(`Mensagem ${mensagem.id} salva, mas a notificação para a doadora ${doadoraId} falhou.`, erro instanceof Error ? erro.stack : undefined);
      }
    }
    return mensagem;
  }

  /** Marca como lidas as mensagens do outro lado (abrir a conversa = ler). */
  async marcarLidas(doadoraId: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);
    await this.garantirDoadoraExiste(doadoraId);

    const { count } = await this.prisma.mensagem.updateMany({
      where: { doadoraId, remetente: remetenteOposto(usuario), lida: false },
      data: { lida: true },
    });
    return { marcadas: count };
  }

  /**
   * Caixa de entrada da equipe: uma linha por doadora que tem conversa, da mais recente para a
   * mais antiga, com a última mensagem e quantas a doadora mandou que a equipe ainda não leu.
   */
  async conversas(filtros: PaginacaoDto) {
    // Ordenar pela última mensagem pede agrupar por doadora (a tabela não tem "conversa").
    const [grupos, total] = await Promise.all([
      this.prisma.mensagem.groupBy({
        by: ['doadoraId'],
        _max: { dataEnvio: true },
        orderBy: { _max: { dataEnvio: 'desc' } },
        skip: (filtros.page - 1) * filtros.pageSize,
        take: filtros.pageSize,
      }),
      this.prisma.doadora.count({ where: { mensagens: { some: {} } } }),
    ]);
    const ids = grupos.map((g) => g.doadoraId);
    if (ids.length === 0) return { itens: [], total };

    const [doadoras, ultimas, naoLidas] = await Promise.all([
      this.prisma.doadora.findMany({ where: { id: { in: ids } }, select: { id: true, matricula: true, usuario: { select: { nome: true } } } }),
      // distinct + ordem decrescente = a mensagem mais recente de cada doadora.
      this.prisma.mensagem.findMany({
        where: { doadoraId: { in: ids } },
        distinct: ['doadoraId'],
        orderBy: [{ doadoraId: 'asc' }, { dataEnvio: 'desc' }, { id: 'desc' }],
        select: { doadoraId: true, ...selecaoMensagem },
      }),
      this.prisma.mensagem.groupBy({ by: ['doadoraId'], where: { doadoraId: { in: ids }, remetente: 'doadora', lida: false }, _count: { _all: true } }),
    ]);

    const itens = ids.map((id) => {
      const doadora = doadoras.find((d) => d.id === id)!;
      const { doadoraId: _, ...ultimaMensagem } = ultimas.find((m) => m.doadoraId === id)!;
      return {
        doadoraId: id,
        nome: doadora.usuario.nome,
        matricula: doadora.matricula,
        ultimaMensagem,
        naoLidas: naoLidas.find((n) => n.doadoraId === id)?._count._all ?? 0,
      };
    });
    return { itens, total };
  }

  /** Contador do painel da equipe: mensagens de doadoras ainda não lidas e em quantas conversas. */
  async naoLidas() {
    const grupos = await this.prisma.mensagem.groupBy({ by: ['doadoraId'], where: { remetente: 'doadora', lida: false }, _count: { _all: true } });
    return { mensagens: grupos.reduce((soma, g) => soma + g._count._all, 0), conversas: grupos.length };
  }

  // ---------------------------------------------------------------------------

  private async garantirDoadoraExiste(id: number): Promise<void> {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: { id: true } });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');
  }

  private async contaDaEquipe(): Promise<number> {
    const equipe = await this.prisma.profissionalBlh.findFirst({ select: { id: true }, orderBy: { id: 'asc' } });
    // Só acontece se o banco for criado sem a conta da equipe (o seed sempre cria).
    if (!equipe) throw new ServiceUnavailableException('Não foi possível enviar a mensagem agora. Tente novamente mais tarde.');
    return equipe.id;
  }
}
