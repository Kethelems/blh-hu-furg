import { IndicadoresColetas, MetaAtual, ResumoIndicadores } from '../tipos';
import { requisicao } from './api';

/** Indicadores (UC14) e meta de captação (UC19, UC23). As permissões são conferidas no backend. */

export function buscarIndicadores(filtros: { dataInicio: string; dataFim: string; bairro?: string; cidade?: string }) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) if (valor) parametros.set(chave, valor);
  return requisicao<IndicadoresColetas>(`/indicadores/coletas?${parametros}`, { autenticada: true });
}

export const buscarResumo = (mes?: string) => requisicao<ResumoIndicadores>(`/indicadores/resumo${mes ? `?mes=${mes}` : ''}`, { autenticada: true });

export const buscarMetaAtual = () => requisicao<MetaAtual>('/metas/atual', { autenticada: true });

export const definirMeta = (mes: string, litrosMeta: number) =>
  requisicao<{ mes: string; litrosMeta: number }>(`/metas/${mes}`, { metodo: 'PUT', corpo: { litrosMeta }, autenticada: true });
