import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { diaMes, hojeNoBlh, somarDias } from '../common/datas';
import { PrismaService } from '../prisma/prisma.service';

/** Quantos dias antes do vencimento a doadora recebe "exames vencendo" (decisão da autora). */
export const DIAS_AVISO_VENCIMENTO = 15;

/**
 * Validade dos exames (RF30). Todo dia, para doadoras ativas e aptas: perto do vencimento,
 * avisa; vencidos, a aptidão volta para "pendente" (o cadastro continua ativo) e a doadora é
 * avisada para reenviar exames. Roda às 7h e quando a API liga; rodar de novo não repete aviso.
 */
@Injectable()
export class VencimentoExamesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VencimentoExamesService.name);

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'test') void this.executar();
  }

  @Cron('5 7 * * *', { name: 'vencimento-de-exames', timeZone: 'America/Sao_Paulo' })
  async executar() {
    try {
      const { avisadas, vencidas } = await this.verificar();
      if (avisadas + vencidas > 0) this.logger.log(`Exames: ${avisadas} aviso(s) de vencimento, ${vencidas} doadora(s) voltaram para pendente.`);
    } catch (erro) {
      this.logger.error('Falha ao verificar o vencimento dos exames.', erro instanceof Error ? erro.stack : undefined);
    }
  }

  async verificar(agora = new Date()): Promise<{ avisadas: number; vencidas: number }> {
    const hoje = hojeNoBlh(agora);
    const limiteAviso = somarDias(hoje, DIAS_AVISO_VENCIMENTO);

    const doadoras = await this.prisma.doadora.findMany({
      where: { statusCadastro: 'ativo', statusAptidao: 'apta', dataValidadeExames: { lte: limiteAviso } },
      select: { id: true, dataValidadeExames: true },
    });

    let avisadas = 0;
    let vencidas = 0;
    for (const doadora of doadoras) {
      const validade = doadora.dataValidadeExames!;

      if (validade <= hoje) {
        // Venceu: volta para pendente e avisa, as duas coisas juntas (ou nenhuma).
        await this.prisma.$transaction([
          this.prisma.doadora.update({ where: { id: doadora.id }, data: { statusAptidao: 'pendente' } }),
          this.prisma.notificacao.create({
            data: {
              doadoraId: doadora.id,
              tipo: 'exames_vencidos',
              mensagem:
                'Seus exames venceram (6 meses desde a validação). Seu cadastro continua ativo: para voltar a doar, envie exames atualizados em "Meu cadastro" > "Documentos e exames" e a equipe valida de novo.',
            },
          }),
        ]);
        vencidas += 1;
        continue;
      }

      // Perto de vencer: um aviso por validade (se já avisou dentro da janela, não repete).
      const jaAvisada = await this.prisma.notificacao.findFirst({
        where: { doadoraId: doadora.id, tipo: 'exames_vencendo', dataEnvio: { gte: somarDias(validade, -DIAS_AVISO_VENCIMENTO - 1) } },
        select: { id: true },
      });
      if (jaAvisada) continue;
      await this.prisma.notificacao.create({
        data: {
          doadoraId: doadora.id,
          tipo: 'exames_vencendo',
          mensagem: `Seus exames vencem em ${diaMes(validade)}. Para continuar apta a doar, envie exames atualizados em "Meu cadastro" > "Documentos e exames".`,
        },
      });
      avisadas += 1;
    }
    return { avisadas, vencidas };
  }
}
