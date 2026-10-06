import { Coleta, LocalColeta, Periodo, Posto, ResultadoLab, StatusColeta, TipoColeta } from '../tipos';
import { requisicao, requisicaoPaginada } from './api';

/**
 * Chamadas do módulo Coletas. Quem pode o quê é conferido no backend: a doadora só informa
 * disponibilidade e vê as próprias coletas; agendar, cancelar, registrar e resultado são da equipe.
 */

export interface FiltrosColetas {
  statusColeta?: StatusColeta;
  tipo?: TipoColeta;
  resultadoLaboratorio?: ResultadoLab;
  bairro?: string;
  dataInicio?: string;
  dataFim?: string;
  doadoraId?: number;
  page: number;
  pageSize: number;
}

export function listarColetas(filtros: FiltrosColetas) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') parametros.set(chave, String(valor));
  }
  return requisicaoPaginada<Coleta>(`/coletas?${parametros}`);
}

export const buscarColeta = (id: number) => requisicao<Coleta>(`/coletas/${id}`, { autenticada: true });

/** (Doadora) "Tenho leite disponível" (UC04). */
export const informarDisponibilidade = (dados: { localColeta: LocalColeta; postoSelecionado: Posto | null; quantidadeFrascos: number; observacoes: string | null }) =>
  requisicao<Coleta>('/coletas', { metodo: 'POST', corpo: dados, autenticada: true });

/** (Equipe) Visita agendada direto, como a entrega do kit (UC10). */
export const criarVisita = (
  doadoraId: number,
  dados: { tipo: TipoColeta; localColeta: LocalColeta; postoSelecionado: Posto | null; quantidadeFrascos: number | null; dataAgendada: string; periodo: Periodo; observacoes: string | null },
) => requisicao<Coleta>(`/doadoras/${doadoraId}/coletas`, { metodo: 'POST', corpo: dados, autenticada: true });

export const agendarColeta = (id: number, dados: { dataAgendada: string; periodo: Periodo; observacoes: string | null }) =>
  requisicao<Coleta>(`/coletas/${id}/agendar`, { metodo: 'PATCH', corpo: dados, autenticada: true });

export const cancelarColeta = (id: number) => requisicao<Coleta>(`/coletas/${id}/cancelar`, { metodo: 'PATCH', autenticada: true });

export const registrarColeta = (id: number, dados: Record<string, unknown>) =>
  requisicao<Coleta>(`/coletas/${id}/registrar`, { metodo: 'POST', corpo: dados, autenticada: true });

export const registrarResultado = (registroId: number, dados: { resultadoLaboratorio: 'aproveitado' | 'descartado'; dataPasteurizacao: string }) =>
  requisicao<Coleta>(`/registros-coleta/${registroId}/resultado`, { metodo: 'PATCH', corpo: dados, autenticada: true });

/**
 * (Doadora) Rota de coleta em casa pelo bairro do cadastro (RN01, calculada pelo backend), para
 * mostrar quando a equipe passa. domiciliar = null quando ela não pode receber em casa (motivo diz por quê).
 */
export const buscarMinhaRota = () =>
  requisicao<{ domiciliar: Coleta['rota'] | null; bairro: string | null; motivo: string | null }>('/coletas/rota', { autenticada: true });
