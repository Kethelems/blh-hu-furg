import { Conversa, MensagemChat, ModeloMensagem, Notificacao, SecaoOrientacao, TipoNotificacao } from '../tipos';
import { requisicao, requisicaoPaginada } from './api';

/** Chamadas de orientações, notificações e mensagens. Sem tempo real: as telas buscam de novo. */

export const buscarOrientacoes = () => requisicao<{ secoes: SecaoOrientacao[]; fonte: string }>('/orientacoes');

// --- Notificações ---

export function listarNotificacoes(filtros: { page: number; pageSize: number; lida?: boolean; tipo?: TipoNotificacao }) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) if (valor !== undefined) parametros.set(chave, String(valor));
  return requisicaoPaginada<Notificacao>(`/notificacoes?${parametros}`);
}

/** Quantas não lidas: basta 1 item, o total vem em meta.total. */
export const contarNotificacoesNaoLidas = async () => (await listarNotificacoes({ lida: false, page: 1, pageSize: 1 })).meta.total;

export const marcarNotificacaoLida = (id: number) => requisicao<Notificacao>(`/notificacoes/${id}/marcar-lida`, { metodo: 'PATCH', autenticada: true });

export const marcarTodasNotificacoesLidas = () => requisicao<{ marcadas: number }>('/notificacoes/marcar-todas-lidas', { metodo: 'PATCH', autenticada: true });

export type GrupoAviso = 'aptas' | 'coleta_no_dia';

/** RF18: aviso da equipe para um grupo. */
export const enviarAvisoEmGrupo = (dados: { grupo: GrupoAviso; data?: string; bairro: string | null; mensagem: string }) =>
  requisicao<{ enviadas: number }>('/notificacoes/grupo', { metodo: 'POST', corpo: dados, autenticada: true });

// --- Mensagens (UC16) ---

export const listarMensagens = (doadoraId: number) => requisicao<MensagemChat[]>(`/doadoras/${doadoraId}/mensagens`, { autenticada: true });

export const enviarMensagem = (doadoraId: number, conteudo: string) =>
  requisicao<MensagemChat>(`/doadoras/${doadoraId}/mensagens`, { metodo: 'POST', corpo: { conteudo }, autenticada: true });

export const marcarMensagensLidas = (doadoraId: number) =>
  requisicao<{ marcadas: number }>(`/doadoras/${doadoraId}/mensagens/marcar-lidas`, { metodo: 'PATCH', autenticada: true });

/** Caixa de entrada da equipe. "id" = doadoraId, porque a lista paginada identifica os itens por id. */
export async function listarConversas(page: number, pageSize: number) {
  const { itens, meta } = await requisicaoPaginada<Conversa>(`/mensagens/conversas?page=${page}&pageSize=${pageSize}`);
  return { itens: itens.map((c) => ({ ...c, id: c.doadoraId })), meta };
}

export const contarMensagensNaoLidas = () => requisicao<{ mensagens: number; conversas: number }>('/mensagens/nao-lidas', { autenticada: true });

export const buscarModelos = () => requisicao<ModeloMensagem[]>('/mensagens/modelos', { autenticada: true });
