import { Alert, Platform } from 'react-native';

/**
 * Confirmações e avisos que funcionam no celular e no navegador. O Alert do React Native não
 * funciona na web, então lá são usados window.confirm e window.alert.
 */
interface OpcoesConfirmacao {
  titulo: string;
  mensagem: string;
  /** Texto do botão que confirma (ex.: "Inativar"). */
  confirmar: string;
  cancelar?: string;
  /** Ação destrutiva (botão vermelho no iOS). */
  destrutivo?: boolean;
}

/** true se confirmou, false se cancelou. */
export function confirmar({ titulo, mensagem, confirmar: textoConfirmar, cancelar = 'Cancelar', destrutivo }: OpcoesConfirmacao): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${titulo}\n\n${mensagem}`) ?? false);
  }
  return new Promise((resolver) => {
    Alert.alert(
      titulo,
      mensagem,
      [
        { text: cancelar, style: 'cancel', onPress: () => resolver(false) },
        { text: textoConfirmar, style: destrutivo ? 'destructive' : 'default', onPress: () => resolver(true) },
      ],
      { cancelable: true, onDismiss: () => resolver(false) },
    );
  });
}

/** Aviso simples, com "OK". */
export function avisar(titulo: string, mensagem: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(`${titulo}\n\n${mensagem}`);
    return;
  }
  Alert.alert(titulo, mensagem);
}
