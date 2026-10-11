import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { LocalColeta, Periodo, Prisma, TipoColeta } from '@prisma/client';
import { hojeNoBlh, inicioDoDiaNoBlh, quando, somarDias } from '../common/datas';
import { POSTOS, Posto } from '../coletas/rotas';
import { PrismaService } from '../prisma/prisma.service';

type Lembrete = 'lembrete_vespera' | 'lembrete_dia';

interface ColetaDoLembrete {
  doadoraId: number;
  tipo: TipoColeta;
  dataAgendada: Date | null;
  periodo: Periodo | null;
  localColeta: LocalColeta;
  postoSelecionado: string | null;
}

/**
 * Lembretes automáticos de véspera e do dia da coleta (UC13). Uma rotina dentro da própria API,
 * sem fila nem serviço externo: roda todo dia às 7h e também quando a API liga, porque o
 * computador pode estar desligado às 7h. Rodar mais de uma vez no dia não repete lembrete.
 */
@Injectable()
export class LembretesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(LembretesService.name);

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    // Nos testes a API sobe com o banco simulado; a rotina tem testes próprios.
    if (process.env.NODE_ENV !== 'test') void this.executar();
  }

  @Cron('0 7 * * *', { name: 'lembretes-de-coleta', timeZone: 'America/Sao_Paulo' })
  async executar() {
    try {
      const criados = await this.gerarLembretes();
      if (criados > 0) this.logger.log(`${criados} lembrete(s) de coleta enviado(s).`);
    } catch (erro) {
      // Falha na rotina não pode derrubar a API; tenta de novo na próxima execução.
      this.logger.error('Falha ao gerar os lembretes de coleta.', erro instanceof Error ? erro.stack : undefined);
    }
  }

  /** Cria os lembretes que faltam para as coletas agendadas de hoje e de amanhã. Devolve quantos criou. */
  async gerarLembretes(agora = new Date()): Promise<number> {
    const hoje = hojeNoBlh(agora);
    const coletas = await this.prisma.coleta.findMany({
      where: { statusColeta: 'agendada', dataAgendada: { in: [hoje, somarDias(hoje, 1)] }, doadora: { statusCadastro: 'ativo' } },
      select: { doadoraId: true, tipo: true, dataAgendada: true, periodo: true, localColeta: true, postoSelecionado: true },
    });
    if (coletas.length === 0) return 0;

    // Lembretes já enviados hoje: a chave "doadora:tipo" impede repetir.
    const jaEnviados = await this.prisma.notificacao.findMany({
      where: {
        tipo: { in: ['lembrete_vespera', 'lembrete_dia'] },
        dataEnvio: { gte: inicioDoDiaNoBlh(agora) },
        doadoraId: { in: coletas.map((c) => c.doadoraId) },
      },
      select: { doadoraId: true, tipo: true },
    });
    const enviados = new Set(jaEnviados.map((n) => `${n.doadoraId}:${n.tipo}`));

    const novos: Prisma.NotificacaoCreateManyInput[] = [];
    for (const coleta of coletas) {
      const tipo: Lembrete = coleta.dataAgendada!.getTime() === hoje.getTime() ? 'lembrete_dia' : 'lembrete_vespera';
      const chave = `${coleta.doadoraId}:${tipo}`;
      if (enviados.has(chave)) continue;
      enviados.add(chave); // duas visitas no mesmo dia geram um lembrete só
      novos.push({ doadoraId: coleta.doadoraId, tipo, mensagem: textoDoLembrete(coleta, tipo) });
    }
    if (novos.length === 0) return 0;

    const { count } = await this.prisma.notificacao.createMany({ data: novos });
    return count;
  }
}

/** Ex.: "Amanhã (sexta-feira, 17/10, de manhã) a equipe do BLH passa na sua casa para recolher o leite. ..." */
export function textoDoLembrete(coleta: ColetaDoLembrete, tipo: Lembrete): string {
  const dia = `${tipo === 'lembrete_dia' ? 'Hoje' : 'Amanhã'} (${quando(coleta.dataAgendada!, coleta.periodo)})`;
  const posto = POSTOS[coleta.postoSelecionado as Posto] ?? 'posto combinado';

  if (coleta.tipo === 'entrega_kit') {
    return coleta.localColeta === 'domiciliar'
      ? `${dia} a equipe do BLH leva o seu kit de coleta.`
      : `${dia} você retira o seu kit de coleta no posto ${posto}.`;
  }
  return coleta.localColeta === 'domiciliar'
    ? `${dia} a equipe do BLH passa na sua casa para recolher o leite. Deixe os frascos no congelador até a equipe chegar.`
    : `${dia} é o dia de entregar o leite no posto ${posto}. Leve os frascos congelados em caixa térmica com gelo reciclável.`;
}
