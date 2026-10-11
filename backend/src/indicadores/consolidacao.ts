import { ResultadoLab, TipoColeta } from '@prisma/client';
import { normalizarBairro } from '../coletas/rotas';

/**
 * Cálculo dos indicadores de coleta (UC14), sem acesso ao banco, para ser testado caso a caso
 * (consolidacao.spec.ts). O Service busca os registros do período e entrega aqui.
 */

/** O que o cálculo precisa de cada registro de coleta realizada. Volumes em ml. */
export interface RegistroParaIndicador {
  /** Dia da coleta em Rio Grande, "AAAA-MM-DD". */
  dia: string;
  tipo: TipoColeta;
  bairro: string | null;
  volumeMl: number | null;
  volumeDescartadoMl: number | null;
  resultadoLaboratorio: ResultadoLab | null;
}

export interface IndicadoresDeColeta {
  /** Toda visita realizada: coleta de leite e entrega de kit. */
  atendimentos: number;
  coletasLeite: number;
  entregasKit: number;
  volumeColetadoMl: number;
  descartadoColetaMl: number;
  descartadoLaboratorioMl: number;
  descartadoTotalMl: number;
  /** Descarte total sobre o volume coletado, de 0 a 100 (uma casa). 0 quando não há volume. */
  percentualDescartado: number;
  /** Frascos (coletas de leite) por resultado da análise pós-pasteurização (UC17). */
  laboratorio: { aguardando: number; aproveitados: number; descartados: number };
  /** Volume por dia, em ordem de data (só os dias com coleta). */
  porDia: { data: string; volumeMl: number }[];
  /** Por bairro, do maior volume para o menor. bairro null = entrega em posto. */
  porBairro: { bairro: string | null; atendimentos: number; volumeMl: number }[];
}

/** Soma com uma casa decimal, para 0,1 + 0,2 não virar 0,30000000000000004. */
const somar = (a: number, b: number) => Math.round((a + b) * 10) / 10;

export function consolidar(registros: RegistroParaIndicador[]): IndicadoresDeColeta {
  const resultado: IndicadoresDeColeta = {
    atendimentos: registros.length,
    coletasLeite: 0,
    entregasKit: 0,
    volumeColetadoMl: 0,
    descartadoColetaMl: 0,
    descartadoLaboratorioMl: 0,
    descartadoTotalMl: 0,
    percentualDescartado: 0,
    laboratorio: { aguardando: 0, aproveitados: 0, descartados: 0 },
    porDia: [],
    porBairro: [],
  };
  const porDia = new Map<string, number>();
  // Chave normalizada (bairro é digitado à mão: "Centro" e "centro " são o mesmo); exibe o 1º nome visto.
  const porBairro = new Map<string | null, { bairro: string | null; atendimentos: number; volumeMl: number }>();

  for (const r of registros) {
    const chave = r.bairro ? normalizarBairro(r.bairro) : null;
    const bairro = porBairro.get(chave) ?? { bairro: r.bairro?.trim() ?? null, atendimentos: 0, volumeMl: 0 };
    bairro.atendimentos += 1;
    porBairro.set(chave, bairro);

    if (r.tipo === 'entrega_kit') {
      resultado.entregasKit += 1;
      continue; // entrega de kit não tem volume
    }

    resultado.coletasLeite += 1;
    const volume = r.volumeMl ?? 0;
    const descartadoNaColeta = r.volumeDescartadoMl ?? 0;
    resultado.volumeColetadoMl = somar(resultado.volumeColetadoMl, volume);
    resultado.descartadoColetaMl = somar(resultado.descartadoColetaMl, descartadoNaColeta);

    // No laboratório o frasco inteiro é descartado, mas o que já saiu na coleta não conta de novo.
    if (r.resultadoLaboratorio === 'descartado') {
      resultado.descartadoLaboratorioMl = somar(resultado.descartadoLaboratorioMl, Math.max(volume - descartadoNaColeta, 0));
      resultado.laboratorio.descartados += 1;
    } else if (r.resultadoLaboratorio === 'aproveitado') {
      resultado.laboratorio.aproveitados += 1;
    } else {
      resultado.laboratorio.aguardando += 1;
    }

    porDia.set(r.dia, somar(porDia.get(r.dia) ?? 0, volume));
    bairro.volumeMl = somar(bairro.volumeMl, volume);
  }

  resultado.descartadoTotalMl = somar(resultado.descartadoColetaMl, resultado.descartadoLaboratorioMl);
  resultado.percentualDescartado = resultado.volumeColetadoMl > 0 ? Math.round((resultado.descartadoTotalMl / resultado.volumeColetadoMl) * 1000) / 10 : 0;
  resultado.porDia = [...porDia].map(([data, volumeMl]) => ({ data, volumeMl })).sort((a, b) => a.data.localeCompare(b.data));
  resultado.porBairro = [...porBairro.values()].sort((a, b) => b.volumeMl - a.volumeMl || b.atendimentos - a.atendimentos);
  return resultado;
}

/** Percentual da meta atingido (uma casa), ou null sem meta. Pode passar de 100. */
export function percentualDaMeta(volumeMl: number, litrosMeta: number | null): number | null {
  if (litrosMeta === null || litrosMeta <= 0) return null;
  return Math.round((volumeMl / 1000 / litrosMeta) * 1000) / 10;
}
