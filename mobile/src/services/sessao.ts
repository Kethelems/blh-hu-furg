import * as SecureStore from 'expo-secure-store';
import { Usuario } from '../tipos';
import { CHAVE_TOKEN, requisicao } from './api';

/**
 * Sessão do usuário: cadastro, login, "quem sou eu" e sair.
 *
 * O token fica no SecureStore (Keychain no iOS, Keystore no Android), que é criptografado
 * pelo próprio sistema, e não no AsyncStorage, que é texto puro no aparelho. O token dá
 * acesso a dados de saúde da doadora (RNF08), então precisa do cofre.
 */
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

/** Autocadastro com a ficha completa (uma chamada só). A API já devolve o token: entra direto. */
export async function cadastrar(ficha: Record<string, unknown>): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/cadastro', { metodo: 'POST', corpo: ficha });
  await SecureStore.setItemAsync(CHAVE_TOKEN, sessao.token);
  return sessao.usuario;
}

/**
 * Primeiro acesso (RF27): doadora já cadastrada (ex.: pela equipe) cria a senha confirmando
 * CPF + data de nascimento. A API devolve o token: já entra no app.
 */
export async function primeiroAcesso(dados: { cpf: string; dataNascimento: string; senha: string }): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/primeiro-acesso', { metodo: 'POST', corpo: dados });
  await SecureStore.setItemAsync(CHAVE_TOKEN, sessao.token);
  return sessao.usuario;
}

/** Busca o usuário do token guardado. Sem token guardado → null (precisa entrar). */
export async function buscarUsuarioLogado(): Promise<Usuario | null> {
  const token = await SecureStore.getItemAsync(CHAVE_TOKEN);
  if (!token) return null;
  return requisicao<Usuario>('/auth/me', { autenticada: true });
}

export async function sair(): Promise<void> {
  await SecureStore.deleteItemAsync(CHAVE_TOKEN);
}
