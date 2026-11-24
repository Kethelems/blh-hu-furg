import { Doadora, DoadoraResumo, HistoricoSaude, Lactente, StatusAptidao, StatusCadastro } from '../tipos';
import { DadosCertificado } from '../certificadoPdf';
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

/** Lista da equipe, com busca e filtros. */
export function listarDoadoras(filtros: FiltrosDoadoras) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== '') parametros.set(chave, String(valor));
  }
  return requisicaoPaginada<DoadoraResumo>(`/doadoras?${parametros}`);
}

/** UC08: cadastro presencial pela equipe, sem senha. */
export const cadastrarDoadora = (ficha: Record<string, unknown>) =>
  requisicao<Doadora>('/doadoras', { metodo: 'POST', corpo: ficha, autenticada: true });

export const reativarDoadora = (id: number) =>
  requisicao<Doadora>(`/doadoras/${id}/reativar`, { metodo: 'PATCH', autenticada: true });

/** Chamadas do módulo Doadora. O backend confere se a doadora acessa só o próprio cadastro. */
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

/** Dia em que a doadora começou a encher o frasco (validade de 15 dias do leite). */
export const informarInicioFrasco = (id: number, data: string) =>
  requisicao<Doadora>(`/doadoras/${id}/inicio-frasco`, { metodo: 'PATCH', corpo: { data }, autenticada: true });

/** Equipe libera kit e coleta com exames a atualizar (doadora pendente). */
export const liberarColeta = (id: number, liberada: boolean) =>
  requisicao<Doadora>(`/doadoras/${id}/liberar-coleta`, { metodo: 'PATCH', corpo: { liberada }, autenticada: true });

/** Equipe gera o código de acesso de uso único (24 h) para a doadora criar ou redefinir a senha. */
export const gerarCodigoAcesso = (id: number) =>
  requisicao<{ codigo: string; validoAte: string }>(`/doadoras/${id}/codigo-acesso`, { metodo: 'POST', autenticada: true });

/** UC21: dados do certificado (equipe, e a própria doadora ao sair). */
export const buscarCertificado = (id: number) => requisicao<DadosCertificado>(`/doadoras/${id}/certificado`, { autenticada: true });

/** Resumo das doações (UC07): a doadora vê só o dela (conferido no backend). */
export const buscarResumoDoacoes = (id: number) =>
  requisicao<{ doacoes: number; volumeTotalMl: number; primeiraDoacao: string | null; ultimaDoacao: string | null }>(`/doadoras/${id}/doacoes/resumo`, { autenticada: true });
