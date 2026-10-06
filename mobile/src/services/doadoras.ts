import { Doadora, DoadoraResumo, HistoricoSaude, Lactente, StatusAptidao, StatusCadastro } from '../tipos';
import { requisicao, requisicaoPaginada } from './api';

export interface FiltrosDoadoras {
  busca?: string;
  statusCadastro?: StatusCadastro;
  statusAptidao?: StatusAptidao;
  /** Aptas e ativas, ainda sem entrega de kit registrada. */
  aguardandoKit?: boolean;
  page: number;
  pageSize: number;
}

/** (Equipe) Listagem paginada com busca e filtros pelos dois status (separados). */
export function listarDoadoras(filtros: FiltrosDoadoras) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') parametros.set(chave, String(valor));
  }
  return requisicaoPaginada<DoadoraResumo>(`/doadoras?${parametros}`);
}

/** (Equipe) Cadastro presencial (UC08): mesma ficha do autocadastro, sem senha. */
export const cadastrarDoadora = (ficha: Record<string, unknown>) =>
  requisicao<Doadora>('/doadoras', { metodo: 'POST', corpo: ficha, autenticada: true });

export const reativarDoadora = (id: number) =>
  requisicao<Doadora>(`/doadoras/${id}/reativar`, { metodo: 'PATCH', autenticada: true });

/**
 * Chamadas do módulo Doadora. Todas autenticadas: o backend confere se a doadora está
 * acessando o PRÓPRIO cadastro (esconder botão no app não é controle de acesso).
 */
export const buscarDoadora = (id: number) => requisicao<Doadora>(`/doadoras/${id}`, { autenticada: true });

export const atualizarDoadora = (id: number, dados: Record<string, unknown>) =>
  requisicao<Doadora>(`/doadoras/${id}`, { metodo: 'PATCH', corpo: dados, autenticada: true });

export const arquivarDoadora = (id: number) =>
  requisicao<Doadora>(`/doadoras/${id}/arquivar`, { metodo: 'PATCH', autenticada: true });

/** null = histórico ainda não preenchido. */
export const buscarHistorico = (id: number) =>
  requisicao<HistoricoSaude | null>(`/doadoras/${id}/historico-saude`, { autenticada: true });

export const salvarHistorico = (id: number, dados: Record<string, unknown>) =>
  requisicao<HistoricoSaude>(`/doadoras/${id}/historico-saude`, { metodo: 'PUT', corpo: dados, autenticada: true });

export const listarLactentes = (id: number) => requisicao<Lactente[]>(`/doadoras/${id}/lactentes`, { autenticada: true });

export const adicionarLactente = (id: number, dados: Record<string, unknown>) =>
  requisicao<Lactente>(`/doadoras/${id}/lactentes`, { metodo: 'POST', corpo: dados, autenticada: true });

export const atualizarLactente = (id: number, lactenteId: number, dados: Record<string, unknown>) =>
  requisicao<Lactente>(`/doadoras/${id}/lactentes/${lactenteId}`, { metodo: 'PATCH', corpo: dados, autenticada: true });
