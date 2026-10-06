import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { ArquivoBaixado } from '../services/api';
import { baixarDocumento } from '../services/documentos';
import { cores } from '../theme';
import { NOME_TIPO_DOCUMENTO } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Mostra um documento. Imagem aparece na tela; PDF abre no leitor do celular ou numa aba nova no
 * navegador. A cópia baixada é apagada ao sair (dado de saúde, RNF08).
 */
export function VerDocumentoScreen({ route }: PropsTela<'VerDocumento'>) {
  const { documentoId, tipoDocumento } = route.params;
  const [arquivo, setArquivo] = useState<ArquivoBaixado | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAbrir, setErroAbrir] = useState<string | null>(null);
  const baixado = useRef<ArquivoBaixado | null>(null);

  const baixar = useCallback(async () => {
    setErro(null);
    setArquivo(null);
    try {
      const local = await baixarDocumento(documentoId);
      baixado.current = local;
      setArquivo(local);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, [documentoId]);

  useEffect(() => {
    void baixar();
    // Ao sair, apaga a cópia local.
    return () => baixado.current?.apagar();
  }, [baixar]);

  if (erro) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={baixar} />;
  if (!arquivo) return <Carregando />;

  const naWeb = Platform.OS === 'web';

  async function abrirPdf() {
    setErroAbrir(null);
    if (naWeb) {
      globalThis.open?.(arquivo!.uri, '_blank');
      return;
    }
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setErroAbrir('Este aparelho não tem um aplicativo para abrir PDF.');
        return;
      }
      await Sharing.shareAsync(arquivo!.uri, { mimeType: 'application/pdf', dialogTitle: NOME_TIPO_DOCUMENTO[tipoDocumento] });
    } catch {
      setErroAbrir('Não foi possível abrir o PDF.');
    }
  }

  return (
    <Tela>
      <Text style={estilos.titulo}>{NOME_TIPO_DOCUMENTO[tipoDocumento]}</Text>
      {arquivo.ehPdf ? (
        <View style={estilos.pdf}>
          <Text style={estilos.texto}>{naWeb ? 'Este documento é um PDF. Clique abaixo para abrir numa aba nova.' : 'Este documento é um PDF. Toque abaixo para abrir no leitor de PDF do celular.'}</Text>
          {erroAbrir && <Mensagem texto={erroAbrir} />}
          <Botao titulo="Abrir PDF" aoPressionar={abrirPdf} />
        </View>
      ) : (
        <Image source={{ uri: arquivo.uri }} style={estilos.imagem} resizeMode="contain" accessibilityLabel={`Foto: ${NOME_TIPO_DOCUMENTO[tipoDocumento]}`} />
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: 19, fontFamily: fontes.titulo, color: cores.tinta, marginBottom: 12 },
  imagem: { width: '100%', aspectRatio: 0.75, backgroundColor: cores.branco, borderRadius: 12 },
  pdf: { gap: 12 },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, lineHeight: 20 },
});
