import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { ArquivoEscolhido } from './api';

export type OrigemArquivo = 'camera' | 'galeria' | 'pdf';

const LIMITE_BYTES = 10 * 1024 * 1024; // mesmo limite do backend
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'application/pdf'];

/** Resultado da escolha: o arquivo pronto para enviar, um aviso (permissão, formato, tamanho) ou nada (cancelou). */
export type ResultadoEscolha = { arquivo: ArquivoEscolhido } | { aviso: string } | null;

/**
 * Abre a câmera, a galeria ou o seletor de PDF e confere o arquivo ANTES de enviar
 * (formato e tamanho), para não gastar os dados móveis da doadora num envio que a API ia
 * recusar. A API confere de novo, inclusive o formato pelo conteúdo do arquivo.
 */
export async function escolherArquivo(origem: OrigemArquivo): Promise<ResultadoEscolha> {
  let arquivo: ArquivoEscolhido;

  // No navegador (PC da equipe) não há câmera para fotografar documento.
  if (origem === 'camera' && Platform.OS === 'web') return { aviso: 'No computador, envie o arquivo pela galeria ou como PDF.' };

  if (origem === 'pdf') {
    const resultado = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (resultado.canceled) return null;
    const a = resultado.assets[0];
    // a.file: só no navegador, o arquivo escolhido pelo seletor do navegador (usado no envio web).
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
    // quality 0.7: foto de celular às vezes passa de 10 MB; comprimida continua legível.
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
