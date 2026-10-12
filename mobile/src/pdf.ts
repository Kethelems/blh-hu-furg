import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { ErroApi } from './services/api';

/**
 * PDFs do app (relatório de indicadores e certificado), montados como HTML. No navegador abre a
 * impressão ("Salvar como PDF"); no celular gera o arquivo e abre o compartilhar.
 */

/** Texto digitado (ex.: bairro, nome) entra no HTML como texto, nunca como código. */
export const escapar = (texto: string) => texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Navegador: imprime por um iframe oculto (sem pop-up). Celular: gera o PDF e abre o compartilhar. */
export async function imprimirOuCompartilhar(html: string, titulo: string): Promise<void> {
  if (Platform.OS === 'web') {
    const quadro = document.createElement('iframe');
    quadro.style.position = 'fixed';
    quadro.style.width = '0';
    quadro.style.height = '0';
    quadro.style.border = '0';
    document.body.appendChild(quadro);
    const doc = quadro.contentWindow!.document;
    doc.open();
    doc.write(html);
    doc.close();
    quadro.contentWindow!.focus();
    quadro.contentWindow!.print();
    // Remove depois que a janela de impressão fecha (print() bloqueia até lá na maioria dos navegadores).
    setTimeout(() => quadro.remove(), 1000);
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) {
    throw new ErroApi('Este aparelho não permite compartilhar arquivos. O PDF não pôde ser aberto.', 0);
  }
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: titulo, UTI: 'com.adobe.pdf' });
}
