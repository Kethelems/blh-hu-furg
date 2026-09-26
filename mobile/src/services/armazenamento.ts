import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Onde o token de sessão fica guardado, conforme a plataforma.
 *
 * - Celular: SecureStore (Keychain no iOS, Keystore no Android), cofre criptografado pelo
 *   sistema. O token dá acesso a dados de saúde (RNF08).
 * - Navegador (PC da equipe, RNF01): sessionStorage, que existe só enquanto a aba está aberta.
 *   Fechou o navegador, deslogou. É o comportamento certo para uma conta COMPARTILHADA num
 *   computador do hospital: ninguém fica logado por esquecimento. (O SecureStore não existe no
 *   navegador.)
 */
const CHAVE_TOKEN = 'blh.token';
const naWeb = Platform.OS === 'web';

export async function obterToken(): Promise<string | null> {
  if (naWeb) return globalThis.sessionStorage?.getItem(CHAVE_TOKEN) ?? null;
  return SecureStore.getItemAsync(CHAVE_TOKEN);
}

export async function salvarToken(token: string): Promise<void> {
  if (naWeb) {
    globalThis.sessionStorage?.setItem(CHAVE_TOKEN, token);
    return;
  }
  await SecureStore.setItemAsync(CHAVE_TOKEN, token);
}

export async function apagarToken(): Promise<void> {
  if (naWeb) {
    globalThis.sessionStorage?.removeItem(CHAVE_TOKEN);
    return;
  }
  await SecureStore.deleteItemAsync(CHAVE_TOKEN);
}
