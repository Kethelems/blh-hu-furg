import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { ErroApi } from './api';

/**
 * Login com Google (RF27) no Android. Usa a biblioteca nativa do Google, que não existe no Expo Go
 * (só num build do próprio app). Por isso ela é carregada só quando disponível, e o botão some
 * no Expo Go e no navegador (que é só da equipe, RNF01).
 */

const CLIENT_ID_WEB = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export const GOOGLE_DISPONIVEL = Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && !!CLIENT_ID_WEB;

/**
 * Abre a escolha de conta do Google e devolve o "ID token", que o backend confere com o Google.
 * null = a pessoa fechou a janela sem escolher.
 */
export async function obterTokenGoogle(): Promise<string | null> {
  // require (e não import) para não carregar o módulo nativo onde ele não existe.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');

  // webClientId: o token sai emitido para o ID que o backend aceita (audience).
  GoogleSignin.configure({ webClientId: CLIENT_ID_WEB });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sai da conta anterior para sempre perguntar qual conta usar (celular compartilhado).
    await GoogleSignin.signOut().catch(() => undefined);
    const resposta = await GoogleSignin.signIn();
    if (!isSuccessResponse(resposta)) return null;
    if (!resposta.data.idToken) throw new ErroApi('Não foi possível entrar com o Google. Tente de novo.', 0);
    return resposta.data.idToken;
  } catch (erro) {
    if (erro instanceof ErroApi) throw erro;
    if (isErrorWithCode(erro) && erro.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new ErroApi('Este celular não tem o Google Play Services atualizado. Entre com e-mail ou CPF e senha.', 0);
    }
    if (isErrorWithCode(erro) && erro.code === statusCodes.IN_PROGRESS) return null; // já tem uma janela aberta
    throw new ErroApi('Não foi possível entrar com o Google. Confira a internet e tente de novo.', 0);
  }
}
