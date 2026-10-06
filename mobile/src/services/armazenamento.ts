import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Onde o token fica guardado. No celular, no SecureStore (armazenamento criptografado do sistema),
 * por dar acesso a dados de saúde (RNF08). No navegador, no sessionStorage, que some ao fechar a
 * aba: a conta da equipe é compartilhada e os computadores são do hospital.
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
