import { Coleta, LocalColeta, Periodo, Posto, ResultadoLab, StatusColeta, TipoColeta } from '../tipos';
import { requisicao, requisicaoPaginada } from './api';

/** Chamadas do módulo Coletas. As permissões são conferidas no backend. */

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

/** UC04: doadora informa que tem leite. */
export const informarDisponibilidade = (dados: { localColeta: LocalColeta; postoSelecionado: Posto | null; quantidadeFrascos: number; observacoes: string | null }) =>
  requisicao<Coleta>('/coletas', { metodo: 'POST', corpo: dados, autenticada: true });

/** UC10: visita agendada pela equipe. */
export const criarVisita = (
  doadoraId: number,
  dados: { tipo: TipoColeta; localColeta: LocalColeta; postoSelecionado: Posto | null; quantidadeFrascos: number | null; dataAgendada: string; periodo: Periodo; recado: string | null; motivoForaDaRota: string | null },
) => requisicao<Coleta>(`/doadoras/${doadoraId}/coletas`, { metodo: 'POST', corpo: dados, autenticada: true });

export const agendarColeta = (id: number, dados: { dataAgendada: string; periodo: Periodo; recado: string | null; motivoForaDaRota: string | null }) =>
  requisicao<Coleta>(`/coletas/${id}/agendar`, { metodo: 'PATCH', corpo: dados, autenticada: true });

export const cancelarColeta = (id: number) => requisicao<Coleta>(`/coletas/${id}/cancelar`, { metodo: 'PATCH', autenticada: true });

/** "Posso nesse dia": a doadora confirma a visita agendada. */
export const confirmarColeta = (id: number) => requisicao<Coleta>(`/coletas/${id}/confirmar`, { metodo: 'PATCH', autenticada: true });

export const pedirOutraData = (id: number) => requisicao<Coleta>(`/coletas/${id}/pedir-outra-data`, { metodo: 'PATCH', autenticada: true });

export const registrarColeta = (id: number, dados: Record<string, unknown>) =>
  requisicao<Coleta>(`/coletas/${id}/registrar`, { metodo: 'POST', corpo: dados, autenticada: true });

export const registrarResultado = (registroId: number, dados: { resultadoLaboratorio: 'aproveitado' | 'descartado'; dataPasteurizacao: string }) =>
  requisicao<Coleta>(`/registros-coleta/${registroId}/resultado`, { metodo: 'PATCH', corpo: dados, autenticada: true });

/** Rota da coleta em casa da doadora (RN01). domiciliar = null quando não pode receber em casa. */
export const buscarMinhaRota = () =>
  requisicao<{ domiciliar: Coleta['rota'] | null; bairro: string | null; motivo: string | null }>('/coletas/rota', { autenticada: true });
