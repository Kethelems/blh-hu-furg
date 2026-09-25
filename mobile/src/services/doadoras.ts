import { Doadora, HistoricoSaude, Lactente } from '../tipos';
import { requisicao } from './api';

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
