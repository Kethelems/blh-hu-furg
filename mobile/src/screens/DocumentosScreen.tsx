import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes } from '../componentes/Opcoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { ArquivoEscolhido, ErroApi } from '../services/api';
import { analisarDocumento, enviarDocumento, listarDocumentos } from '../services/documentos';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { Documento, NOME_TIPO_DOCUMENTO, TIPOS_DOCUMENTO, TipoDocumento } from '../tipos';
import { fontes } from '../tipografia';

const LIMITE_BYTES = 10 * 1024 * 1024; // mesmo limite do backend
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'application/pdf'];

/**
 * Documentos e exames (UC03). A doadora envia os próprios; a equipe também pode enviar em nome
 * dela (cadastro presencial, reativação) e marcar cada documento como analisado.
 *
 * Checagens no celular (tamanho e formato) evitam gastar os dados móveis da doadora num envio
 * que a API ia recusar. A API confere de novo, inclusive o formato pelo conteúdo do arquivo.
 */
export function DocumentosScreen({ navigation, route }: PropsTela<'Documentos'>) {
  const { doadoraId } = route.params;
  const { usuario } = useSessao();
  const ehEquipe = usuario?.perfil === 'equipe';
  const { dados: documentos, erro, carregando, recarregar } = useCarregar(() => listarDocumentos(doadoraId));

  const [tipo, setTipo] = useState<TipoDocumento | null>(null);
  const [erroTipo, setErroTipo] = useState<string | undefined>();
  const [envio, setEnvio] = useState<{ arquivo: ArquivoEscolhido; progresso: number } | null>(null);
  // podeTentarDeNovo: falha de rede/servidor sim; arquivo grande demais ou formato errado, não (precisa escolher outro).
  const [falhou, setFalhou] = useState<{ arquivo: ArquivoEscolhido; mensagem: string; podeTentarDeNovo: boolean } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erroAnalise, setErroAnalise] = useState<string | null>(null);
  const [analisando, setAnalisando] = useState<number | null>(null);
  const cancelamento = useRef<AbortController | null>(null);

  if (carregando && !documentos) return <Carregando />;
  if (erro && !documentos) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  async function escolher(origem: 'camera' | 'galeria' | 'pdf') {
    if (!tipo) {
      setErroTipo('Escolha primeiro o tipo de documento.');
      return;
    }
    setSucesso(null);
    setFalhou(null);
    setAviso(null);

    let arquivo: ArquivoEscolhido | null = null;
    if (origem === 'pdf') {
      const resultado = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
      if (resultado.canceled) return;
      const a = resultado.assets[0];
      arquivo = { uri: a.uri, mimeType: a.mimeType ?? 'application/pdf', nome: a.name, tamanho: a.size ?? null };
    } else {
      const permissao = origem === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissao.granted) {
        setAviso(
          origem === 'camera'
            ? 'Sem permissão para usar a câmera. Libere nas configurações do celular ou escolha da galeria.'
            : 'Sem permissão para acessar a galeria. Libere nas configurações do celular.',
        );
        return;
      }
      // quality 0.7: foto de celular às vezes passa de 10 MB; comprimida continua legível.
      const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const resultado = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
      if (resultado.canceled) return;
      const a = resultado.assets[0];
      arquivo = { uri: a.uri, mimeType: a.mimeType ?? 'image/jpeg', nome: a.fileName ?? 'foto.jpg', tamanho: a.fileSize ?? null };
    }

    if (!TIPOS_ACEITOS.includes(arquivo.mimeType)) {
      setFalhou({ arquivo, mensagem: 'Formato não aceito. Envie uma foto (JPG ou PNG) ou um PDF.', podeTentarDeNovo: false });
      return;
    }
    if (arquivo.tamanho !== null && arquivo.tamanho > LIMITE_BYTES) {
      setFalhou({ arquivo, mensagem: 'O arquivo tem mais de 10 MB. Tire uma nova foto ou envie um PDF menor.', podeTentarDeNovo: false });
      return;
    }
    await enviar(arquivo);
  }

  async function enviar(arquivo: ArquivoEscolhido) {
    if (!tipo || envio) return;
    setFalhou(null);
    setErroTipo(undefined);
    cancelamento.current = new AbortController();
    setEnvio({ arquivo, progresso: 0 });
    try {
      await enviarDocumento(doadoraId, tipo, arquivo, {
        aoProgredir: (progresso) => setEnvio((atual) => (atual ? { ...atual, progresso } : atual)),
        sinal: cancelamento.current.signal,
      });
      setSucesso(`${NOME_TIPO_DOCUMENTO[tipo]} enviado. ${ehEquipe ? '' : 'A equipe do BLH vai analisar.'}`);
      setTipo(null);
      await recarregar();
    } catch (e) {
      // Cancelado pela própria pessoa: não é erro, só não mostra nada.
      if (!(e instanceof ErroApi && e.status === -1)) {
        // 400/413 = o arquivo em si foi recusado: reenviar o mesmo não adianta.
        const recusado = e instanceof ErroApi && (e.status === 400 || e.status === 413);
        setFalhou({ arquivo, mensagem: mensagemDeErro(e), podeTentarDeNovo: !recusado });
      }
    } finally {
      setEnvio(null);
      cancelamento.current = null;
    }
  }

  async function alternarAnalise(documento: Documento) {
    setErroAnalise(null);
    setAnalisando(documento.id);
    try {
      await analisarDocumento(documento.id, documento.statusAnalise === 'analisado' ? 'pendente' : 'analisado');
      await recarregar();
    } catch (e) {
      setErroAnalise(mensagemDeErro(e));
    } finally {
      setAnalisando(null);
    }
  }

  return (
    <Tela>
      <Text style={estilos.titulo}>Documentos enviados</Text>
      {erroAnalise && <Mensagem texto={erroAnalise} />}
      {documentos?.length === 0 && (
        <Text style={estilos.vazio}>
          {ehEquipe ? 'Esta doadora ainda não enviou documentos.' : 'Você ainda não enviou documentos. Envie a carteira de gestante e os exames para a equipe validar sua aptidão.'}
        </Text>
      )}
      {documentos?.map((documento) => (
        <View key={documento.id} style={estilos.item}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>{NOME_TIPO_DOCUMENTO[documento.tipoDocumento]}</Text>
            <Text style={estilos.detalhe}>
              Enviado em {isoParaDataBr(documento.dataEnvio.slice(0, 10))} ·{' '}
              <Text style={documento.statusAnalise === 'analisado' ? estilos.analisado : estilos.pendente}>
                {documento.statusAnalise === 'analisado' ? 'Analisado' : 'Aguardando análise'}
              </Text>
            </Text>
            {ehEquipe && (
              <Pressable onPress={() => alternarAnalise(documento)} disabled={analisando !== null} accessibilityRole="button">
                <Text style={estilos.link}>
                  {analisando === documento.id ? 'Salvando…' : documento.statusAnalise === 'analisado' ? 'Voltar para pendente' : 'Marcar como analisado'}
                </Text>
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => navigation.navigate('VerDocumento', { documento })} style={estilos.ver} accessibilityRole="button" accessibilityLabel={`Ver ${NOME_TIPO_DOCUMENTO[documento.tipoDocumento]}`}>
            <Text style={estilos.link}>Ver</Text>
          </Pressable>
        </View>
      ))}

      <View style={estilos.envio}>
        <Text style={estilos.titulo}>Enviar documento</Text>
        <Text style={estilos.dica}>Foto (JPG ou PNG) ou PDF, até 10 MB. Confira se o documento está legível.</Text>
        {sucesso && <Mensagem tipo="sucesso" texto={sucesso} />}
        {aviso && <Mensagem texto={aviso} />}
        <Opcoes<TipoDocumento>
          rotulo="Tipo de documento"
          opcoes={TIPOS_DOCUMENTO}
          valor={tipo}
          aoMudar={(t) => {
            setTipo(t);
            setErroTipo(undefined);
          }}
          erro={erroTipo}
        />

        {envio ? (
          <View style={estilos.progresso} accessibilityLiveRegion="polite">
            <Text style={estilos.detalhe}>Enviando {envio.arquivo.nome}… {Math.round(envio.progresso * 100)}%</Text>
            <View style={estilos.barra}>
              <View style={[estilos.barraCheia, { width: `${Math.round(envio.progresso * 100)}%` }]} />
            </View>
            <Botao titulo="Cancelar envio" variante="secundario" aoPressionar={() => cancelamento.current?.abort()} />
          </View>
        ) : (
          <View style={estilos.botoes}>
            <Botao titulo="Tirar foto" aoPressionar={() => escolher('camera')} />
            <Botao titulo="Escolher da galeria" variante="secundario" aoPressionar={() => escolher('galeria')} />
            <Botao titulo="Escolher PDF" variante="secundario" aoPressionar={() => escolher('pdf')} />
          </View>
        )}

        {falhou && (
          <>
            <Mensagem texto={falhou.mensagem} />
            {tipo && falhou.podeTentarDeNovo && (
              <Botao titulo="Tentar de novo" variante="secundario" aoPressionar={() => enviar(falhou.arquivo)} />
            )}
          </>
        )}
      </View>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: 17, fontFamily: fontes.titulo, color: cores.tinta, marginBottom: 10 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, lineHeight: 20, marginBottom: 12 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderRadius: raio.pequeno,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 14,
    marginBottom: 10,
  },
  nome: { fontSize: 15, fontFamily: fontes.semiNegrito, color: cores.tinta },
  detalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  analisado: { color: '#2f7d4a', fontFamily: fontes.semiNegrito },
  pendente: { color: cores.rosaForte, fontFamily: fontes.semiNegrito },
  ver: { paddingHorizontal: 12, paddingVertical: 8 },
  link: { color: cores.rosaForte, fontFamily: fontes.semiNegrito, fontSize: 14, paddingTop: 6 },
  envio: { marginTop: 20, borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 16 },
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12, lineHeight: 19 },
  botoes: { gap: 10 },
  progresso: { gap: 10 },
  barra: { height: 8, borderRadius: 4, backgroundColor: cores.cremeEscuro, overflow: 'hidden' },
  barraCheia: { height: 8, backgroundColor: cores.rosaForte },
});
