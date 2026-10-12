import { requisicao } from './api';

/** Configurações da equipe: banner de campanha (UC20) e contas da equipe (UC22). Permissões no backend. */

export interface Banner {
  id: number;
  texto: string;
  imagemUrl: string | null;
}

export const buscarBanner = () => requisicao<Banner | null>('/banner', { autenticada: true });

export const publicarBanner = (dados: { texto: string; imagemUrl: string | null }) => requisicao<Banner>('/banner', { metodo: 'POST', corpo: dados, autenticada: true });

export const desativarBanner = () => requisicao<{ desativados: number }>('/banner/desativar', { metodo: 'PATCH', autenticada: true });

/** Contas da equipe (UC22). */
export interface ContaEquipe {
  id: number;
  nome: string;
  email: string;
  cargo: string | null;
  matricula: string | null;
  criadoEm: string;
}

export const listarContasEquipe = () => requisicao<ContaEquipe[]>('/equipe/administradores', { autenticada: true });

export const criarContaEquipe = (dados: { nome: string; email: string; senha: string; cargo: string | null; matricula: string | null }) =>
  requisicao<ContaEquipe>('/equipe/administradores', { metodo: 'POST', corpo: dados, autenticada: true });
