import * as SecureStore from 'expo-secure-store';
import { requisicao } from './api';

/**
 * Sessão do usuário: login, "quem sou eu" e sair.
 *
 * O token fica no SecureStore (Keychain no iOS, Keystore no Android), que é criptografado
 * pelo próprio sistema, e não no AsyncStorage, que é texto puro no aparelho. O token dá
 * acesso a dados de saúde da doadora (RNF08), então precisa do cofre.
 */
const CHAVE_TOKEN = 'blh.token';

// Espelho do que o backend devolve (UsuarioAutenticadoDto).
export type Perfil = 'doadora' | 'equipe';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  perfil: Perfil;
  doadora: {
    cpf: string;
    matricula: string | null;
    statusCadastro: 'ativo' | 'arquivado';
    statusAptidao: 'apta' | 'nao_apta' | 'pendente';
  } | null;
}

interface Sessao {
  token: string;
  usuario: Usuario;
}

export async function entrar(emailOuCpf: string, senha: string): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/login', {
    metodo: 'POST',
    corpo: { emailOuCpf: emailOuCpf.trim(), senha },
  });
  await SecureStore.setItemAsync(CHAVE_TOKEN, sessao.token);
  return sessao.usuario;
}

/** Busca o usuário do token guardado. Sem token guardado → null (precisa entrar). */
export async function buscarUsuarioLogado(): Promise<Usuario | null> {
  const token = await SecureStore.getItemAsync(CHAVE_TOKEN);
  if (!token) return null;
  return requisicao<Usuario>('/auth/me', { token });
}

export async function sair(): Promise<void> {
  await SecureStore.deleteItemAsync(CHAVE_TOKEN);
}
