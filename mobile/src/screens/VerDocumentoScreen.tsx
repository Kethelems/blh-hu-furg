import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { baixarDocumento } from '../services/documentos';
import { cores } from '../theme';
import { NOME_TIPO_DOCUMENTO } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Mostra um documento enviado. A imagem aparece aqui mesmo; o PDF abre no leitor de PDF do
 * celular (o React Native não exibe PDF sozinho).
 *
 * Privacidade (dado de saúde, RNF08): o arquivo é baixado para a pasta TEMPORÁRIA do app e
 * apagado ao sair desta tela. Nada fica guardado no celular.
 */
export function VerDocumentoScreen({ route }: PropsTela<'VerDocumento'>) {
  const { documento } = route.params;
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAbrir, setErroAbrir] = useState<string | null>(null);
  const baixado = useRef<File | null>(null);

  const baixar = useCallback(async () => {
    setErro(null);
    setArquivo(null);
    try {
      const local = await baixarDocumento(documento.id);
      baixado.current = local;
      setArquivo(local);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, [documento.id]);

  useEffect(() => {
    void baixar();
    return () => {
      // Ao sair da tela, apaga a cópia local do documento.
      try {
        if (baixado.current?.exists) baixado.current.delete();
      } catch {
        // Se não conseguir apagar agora, a pasta temporária é limpa pelo próprio sistema.
      }
    };
  }, [baixar]);

  if (erro) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={baixar} />;
  if (!arquivo) return <Carregando />;

  const ehPdf = arquivo.extension.toLowerCase() === '.pdf' || arquivo.name.toLowerCase().endsWith('.pdf');

  async function abrirPdf() {
    setErroAbrir(null);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setErroAbrir('Este aparelho não tem um aplicativo para abrir PDF.');
        return;
      }
      await Sharing.shareAsync(arquivo!.uri, { mimeType: 'application/pdf', dialogTitle: NOME_TIPO_DOCUMENTO[documento.tipoDocumento] });
    } catch {
      setErroAbrir('Não foi possível abrir o PDF.');
    }
  }

  return (
    <Tela>
      <Text style={estilos.titulo}>{NOME_TIPO_DOCUMENTO[documento.tipoDocumento]}</Text>
      {ehPdf ? (
        <View style={estilos.pdf}>
          <Text style={estilos.texto}>Este documento é um PDF. Toque abaixo para abrir no leitor de PDF do celular.</Text>
          {erroAbrir && <Mensagem texto={erroAbrir} />}
          <Botao titulo="Abrir PDF" aoPressionar={abrirPdf} />
        </View>
      ) : (
        <Image source={{ uri: arquivo.uri }} style={estilos.imagem} resizeMode="contain" accessibilityLabel={`Foto: ${NOME_TIPO_DOCUMENTO[documento.tipoDocumento]}`} />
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
