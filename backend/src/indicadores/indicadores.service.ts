import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dataParaApi } from '../doadoras/doadora.mapper';
import { hojeNoBlh, somarDias } from '../common/datas';
import { PrismaService } from '../prisma/prisma.service';
import { consolidar, percentualDaMeta } from './consolidacao';
import { FiltrosIndicadoresDto } from './dto/indicadores.dto';

/** Período longo demais deixaria a consulta pesada (sem cache, decisão do MVP). */
const MAXIMO_DIAS_PERIODO = 366;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Instante da meia-noite de Rio Grande de um dia "AAAA-MM-DD" (sem horário de verão desde 2019). */
const meiaNoiteNoBlh = (dia: string) => new Date(`${dia}T00:00:00-03:00`);

/** "AAAA-MM" do dia de hoje em Rio Grande. */
const mesAtual = () => dataParaApi(hojeNoBlh())!.slice(0, 7);

/** Primeiro e último dia de um mês "AAAA-MM", em "AAAA-MM-DD". */
function diasDoMes(mes: string): { inicio: string; fim: string } {
  const [ano, numero] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate(); // dia 0 do mês seguinte
  return { inicio: `${mes}-01`, fim: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

/**
 * Indicadores (UC14) e meta de captação (UC19, UC23). Busca só as colunas necessárias dos
 * registros do período e soma em consolidacao.ts. Para o volume do MVP (algumas centenas de
 * coletas por mês) basta; se crescer, a soma passaria para o SQL.
 */
@Injectable()
export class IndicadoresService {
  constructor(private readonly prisma: PrismaService) {}

  /** Relatório do período: atendimentos, volumes, descarte, laboratório, por dia e por bairro. */
  async coletas(filtros: FiltrosIndicadoresDto) {
    if (filtros.dataInicio > filtros.dataFim) {
      // No formato AAAA-MM-DD, a ordem alfabética é a ordem das datas.
      throw new BadRequestException('A data inicial precisa ser igual ou anterior à data final.');
    }
    const dias = (Date.parse(filtros.dataFim) - Date.parse(filtros.dataInicio)) / UM_DIA_MS + 1;
    if (dias > MAXIMO_DIAS_PERIODO) {
      throw new BadRequestException('Escolha um período de no máximo 1 ano.');
    }
    return { dataInicio: filtros.dataInicio, dataFim: filtros.dataFim, ...(await this.consolidarPeriodo(filtros)) };
  }

  /** Resumo do mês: doadoras ativas, litros coletados e comparação com a meta. */
  async resumo(mes = mesAtual()) {
    const { inicio, fim } = diasDoMes(mes);
    const [doadorasAtivas, indicadores, meta] = await Promise.all([
      this.prisma.doadora.count({ where: { statusCadastro: 'ativo' } }),
      this.consolidarPeriodo({ dataInicio: inicio, dataFim: fim }),
      this.buscarMeta(mes),
    ]);
    return {
      mes,
      doadorasAtivas,
      atendimentos: indicadores.atendimentos,
      volumeColetadoMl: indicadores.volumeColetadoMl,
      descartadoTotalMl: indicadores.descartadoTotalMl,
      percentualDescartado: indicadores.percentualDescartado,
      meta: { litros: meta, percentualAtingido: percentualDaMeta(indicadores.volumeColetadoMl, meta) },
    };
  }

  /** UC23: o que a doadora vê. Só a meta e o total do BLH, nada de outras doadoras. */
  async metaAtual() {
    const mes = mesAtual();
    const { inicio, fim } = diasDoMes(mes);
    const [indicadores, litrosMeta] = await Promise.all([this.consolidarPeriodo({ dataInicio: inicio, dataFim: fim }), this.buscarMeta(mes)]);
    return {
      mes,
      litrosMeta,
      litrosCaptados: Math.round(indicadores.volumeColetadoMl / 10) / 100,
      percentualAtingido: percentualDaMeta(indicadores.volumeColetadoMl, litrosMeta),
    };
  }

  /** UC19: cria ou altera a meta do mês (mes_referencia é único: uma meta por mês). */
  async definirMeta(mes: string, litrosMeta: number) {
    const meta = await this.prisma.metaMensal.upsert({
      where: { mesReferencia: mes },
      create: { mesReferencia: mes, litrosMeta },
      update: { litrosMeta },
    });
    return { mes: meta.mesReferencia, litrosMeta: Number(meta.litrosMeta) };
  }

  async meta(mes: string) {
    return { mes, litrosMeta: await this.buscarMeta(mes) };
  }

  // ---------------------------------------------------------------------------

  private async buscarMeta(mes: string): Promise<number | null> {
    const meta = await this.prisma.metaMensal.findUnique({ where: { mesReferencia: mes }, select: { litrosMeta: true } });
    return meta ? Number(meta.litrosMeta) : null;
  }

  /** Registros de coletas realizadas no período (pela data da coleta, em Rio Grande). */
  private async consolidarPeriodo(filtros: { dataInicio: string; dataFim: string; bairro?: string | null; cidade?: string | null }) {
    const where: Prisma.RegistroColetaWhereInput = {
      dataRealizada: { gte: meiaNoiteNoBlh(filtros.dataInicio), lt: meiaNoiteNoBlh(somarDiasIso(filtros.dataFim, 1)) },
      coleta: {
        statusColeta: 'realizada',
        bairro: filtros.bairro ? { contains: filtros.bairro, mode: 'insensitive' } : undefined,
        doadora: filtros.cidade ? { cidade: { contains: filtros.cidade, mode: 'insensitive' } } : undefined,
      },
    };
    const registros = await this.prisma.registroColeta.findMany({
      where,
      select: {
        dataRealizada: true,
        volumeMl: true,
        volumeDescartadoMl: true,
        resultadoLaboratorio: true,
        coleta: { select: { tipo: true, bairro: true } },
      },
    });
    return consolidar(
      registros.map((r) => ({
        dia: dataParaApi(hojeNoBlh(r.dataRealizada!))!,
        tipo: r.coleta.tipo,
        bairro: r.coleta.bairro,
        volumeMl: r.volumeMl === null ? null : Number(r.volumeMl),
        volumeDescartadoMl: r.volumeDescartadoMl === null ? null : Number(r.volumeDescartadoMl),
        resultadoLaboratorio: r.resultadoLaboratorio,
      })),
    );
  }
}

/** "AAAA-MM-DD" somado de n dias. */
const somarDiasIso = (dia: string, n: number) => dataParaApi(somarDias(new Date(`${dia}T00:00:00Z`), n))!;
