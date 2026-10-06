import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { ArquivoEscolhido } from './api';

export type OrigemArquivo = 'camera' | 'galeria' | 'pdf';

const LIMITE_BYTES = 10 * 1024 * 1024; // mesmo limite do backend
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'application/pdf'];

/** Arquivo escolhido, aviso de problema ou null (cancelou). */
export type ResultadoEscolha = { arquivo: ArquivoEscolhido } | { aviso: string } | null;

/**
 * Abre câmera, galeria ou seletor de PDF e confere formato e tamanho antes de enviar, para não
 * gastar dados móveis num envio que seria recusado. A API confere de novo.
 */
export async function escolherArquivo(origem: OrigemArquivo): Promise<ResultadoEscolha> {
  let arquivo: ArquivoEscolhido;

  // No navegador não há câmera.
  if (origem === 'camera' && Platform.OS === 'web') return { aviso: 'No computador, envie o arquivo pela galeria ou como PDF.' };

  if (origem === 'pdf') {
    const resultado = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (resultado.canceled) return null;
    const a = resultado.assets[0];
    // a.file só existe no navegador.
    arquivo = { uri: a.uri, mimeType: a.mimeType ?? 'application/pdf', nome: a.name, tamanho: a.size ?? a.file?.size ?? null, blobWeb: a.file };
  } else {
    const permissao =
      origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      return {
        aviso:
          origem === 'camera'
            ? 'Sem permissão para usar a câmera. Libere nas configurações do celular ou escolha da galeria.'
            : 'Sem permissão para acessar a galeria. Libere nas configurações do celular.',
      };
    }
    // Comprime a foto para não passar de 10 MB.
    const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    const resultado = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
    if (resultado.canceled) return null;
    const a = resultado.assets[0];
    arquivo = {
      uri: a.uri,
      mimeType: a.mimeType ?? a.file?.type ?? 'image/jpeg',
      nome: a.fileName ?? a.file?.name ?? 'foto.jpg',
      tamanho: a.fileSize ?? a.file?.size ?? null,
      blobWeb: a.file,
    };
  }

  if (!TIPOS_ACEITOS.includes(arquivo.mimeType)) {
    return { aviso: 'Formato não aceito. Envie uma foto (JPG ou PNG) ou um PDF.' };
  }
  if (arquivo.tamanho !== null && arquivo.tamanho > LIMITE_BYTES) {
    return { aviso: 'O arquivo tem mais de 10 MB. Tire uma nova foto ou envie um PDF menor.' };
  }
  return { arquivo };
}
