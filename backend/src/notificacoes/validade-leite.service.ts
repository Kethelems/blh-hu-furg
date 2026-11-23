import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { diaMes, hojeNoBlh, somarDias } from '../common/datas';
import { PrismaService } from '../prisma/prisma.service';
import { NotificacoesService } from './notificacoes.service';

/** O leite guardado no freezer vale 15 dias a partir do primeiro dia no frasco. */
export const DIAS_VALIDADE_LEITE = 15;
/** O lembrete vai 3 dias antes, no 12º dia (decisão da autora em 2026-11-19). */
export const DIAS_AVISO_VALIDADE_LEITE = 3;

/**
 * Validade do leite no frasco. Pedido da equipe do BLH: depois que recebem o kit, algumas mães
 * querem encher o frasco e passam dos 15 dias. Todo dia, para doadoras ativas que informaram o
 * início do frasco, avisa quando faltam 3 dias ou menos. Um aviso por frasco: rodar de novo não repete.
 */
@Injectable()
export class ValidadeLeiteService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ValidadeLeiteService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'test') void this.executar();
  }

  @Cron('10 7 * * *', { name: 'validade-do-leite', timeZone: 'America/Sao_Paulo' })
  async executar() {
    try {
      const avisadas = await this.verificar();
      if (avisadas > 0) this.logger.log(`Leite: ${avisadas} aviso(s) de validade do frasco.`);
    } catch (erro) {
      this.logger.error('Falha ao verificar a validade do leite.', erro instanceof Error ? erro.stack : undefined);
    }
  }

  async verificar(agora = new Date()): Promise<number> {
    const hoje = hojeNoBlh(agora);
    // Começou há 12 dias ou mais: faltam 3 dias ou menos para os 15.
    const limite = somarDias(hoje, -(DIAS_VALIDADE_LEITE - DIAS_AVISO_VALIDADE_LEITE));

    const doadoras = await this.prisma.doadora.findMany({
      where: { statusCadastro: 'ativo', dataInicioFrasco: { lte: limite } },
      select: { id: true, dataInicioFrasco: true, inicioFrascoInformadoEm: true },
    });

    let avisadas = 0;
    for (const doadora of doadoras) {
      const inicio = doadora.dataInicioFrasco!;
      // Já avisou sobre este frasco? Conta só aviso enviado depois do início do frasco E depois de
      // a data ser informada: se a doadora corrigiu a data, o aviso antigo não vale para a nova.
      const informadoEm = doadora.inicioFrascoInformadoEm;
      const desde = informadoEm && informadoEm > inicio ? informadoEm : inicio;
      const jaAvisada = await this.prisma.notificacao.findFirst({
        where: { doadoraId: doadora.id, tipo: 'validade_leite', dataEnvio: { gte: desde } },
        select: { id: true },
      });
      if (jaAvisada) continue;

      const vence = somarDias(inicio, DIAS_VALIDADE_LEITE);
      await this.notificacoes.notificar(
        doadora.id,
        'validade_leite',
        vence <= hoje
          ? `O leite guardado desde ${diaMes(inicio)} já passou dos 15 dias. Fale com a equipe do BLH antes de entregar.`
          : `O leite guardado desde ${diaMes(inicio)} vale até ${diaMes(vence)}. Se ainda não avisou, toque em "Tenho leite disponível" para a equipe buscar.`,
      );
      avisadas += 1;
    }
    return avisadas;
  }
}
