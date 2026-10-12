import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEstiloConteudo } from '../componentes/LayoutWeb';
import { Mensagem } from '../componentes/Mensagem';
import { ModelosRapidos } from '../componentes/ModelosRapidos';
import { ErroAoCarregar } from '../componentes/Tela';
import { momentoCurto } from '../formularios/conversores';
import { mensagemDeErro, useAjusteTeclado } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarModelos, enviarMensagem, listarMensagens, marcarMensagensLidas } from '../services/comunicacao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { MensagemChat, ModeloMensagem } from '../tipos';
import { fontes } from '../tipografia';

/** Sem tempo real (decisão do projeto): enquanto a conversa está aberta, busca de novo a cada 15 s. */
const INTERVALO_ATUALIZACAO_MS = 15_000;
const MAXIMO_CARACTERES = 2000; // mesmo limite da API

/** Conversa entre a doadora e a equipe (UC16). A mesma tela serve aos dois perfis. */
export function ConversaScreen({ route }: PropsTela<'Conversa'>) {
  const { doadoraId } = route.params;
  const { usuario } = useSessao();
  const ehEquipe = usuario?.perfil === 'equipe';
  const posicao = useEstiloConteudo();

  const [mensagens, setMensagens] = useState<MensagemChat[] | null>(null);
  const [erroCarregar, setErroCarregar] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [modelos, setModelos] = useState<ModeloMensagem[]>([]);
  const [verModelos, setVerModelos] = useState(false);
  const listaRef = useRef<FlatList<MensagemChat>>(null);
  const ajusteTeclado = useAjusteTeclado();

  const carregar = useCallback(async () => {
    try {
      const recebidas = await listarMensagens(doadoraId);
      setMensagens(recebidas);
      setErroCarregar(null);
      // Abrir a conversa = ler o que o outro lado mandou.
      const ladoDeLa = ehEquipe ? 'doadora' : 'equipe';
      // Se só isso falhar, tenta de novo na próxima atualização; não é erro para quem está lendo.
      if (recebidas.some((m) => m.remetente === ladoDeLa && !m.lida)) marcarMensagensLidas(doadoraId).catch(() => undefined);
    } catch (e) {
      // Numa atualização automática que falha, mantém o que já está na tela.
      setErroCarregar(mensagemDeErro(e));
    }
  }, [doadoraId, ehEquipe]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
      const intervalo = setInterval(() => void carregar(), INTERVALO_ATUALIZACAO_MS);
      return () => clearInterval(intervalo);
    }, [carregar]),
  );

  useEffect(() => {
    if (ehEquipe) buscarModelos().then(setModelos).catch(() => undefined); // sem modelos, ainda dá para escrever
  }, [ehEquipe]);

  async function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setErroEnvio(null);
    setEnviando(true);
    try {
      const nova = await enviarMensagem(doadoraId, conteudo);
      setMensagens((atuais) => [...(atuais ?? []), nova]);
      setTexto('');
      setVerModelos(false);
    } catch (e) {
      // O texto continua no campo para tentar de novo.
      setErroEnvio(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (!mensagens) {
    return erroCarregar ? (
      <ErroAoCarregar mensagem={erroCarregar} aoTentarDeNovo={() => void carregar()} />
    ) : (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={cores.rosaForte} accessibilityLabel="Carregando" />
      </View>
    );
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <KeyboardAvoidingView style={estilos.tela} {...ajusteTeclado}>
        <FlatList
          ref={listaRef}
          data={mensagens}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={[estilos.lista, posicao]}
          // Sempre mostra a mais recente, embaixo.
          onContentSizeChange={() => listaRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            ehEquipe ? null : <Mensagem tipo="info" texto="Não é um chat em tempo real: a equipe do BLH responde assim que puder. Você recebe uma notificação quando houver resposta." />
          }
          ListEmptyComponent={
            <Text style={estilos.vazio}>{ehEquipe ? 'Nenhuma mensagem ainda. Escreva abaixo para iniciar a conversa.' : 'Tem alguma dúvida sobre a doação? Escreva para a equipe do BLH.'}</Text>
          }
          renderItem={({ item }) => <Balao mensagem={item} minha={item.remetente === usuario?.perfil} />}
        />

        <View style={[estilos.rodape, posicao]}>
          {/* A conversa já está na tela, mas a atualização automática falhou (ex.: sem internet). */}
          {erroCarregar && !erroEnvio && <Mensagem tipo="aviso" texto={`${erroCarregar} As mensagens novas podem não aparecer.`} />}
          {erroEnvio && <Mensagem texto={erroEnvio} />}
          {verModelos && modelos.length > 0 && (
            <ModelosRapidos modelos={modelos} aoEscolher={setTexto} rolagem />
          )}
          <View style={estilos.linhaEnvio}>
            {ehEquipe && modelos.length > 0 && (
              <Pressable onPress={() => setVerModelos((v) => !v)} style={estilos.botaoIcone} accessibilityRole="button" accessibilityLabel={verModelos ? 'Esconder modelos' : 'Usar um modelo de mensagem'}>
                <Ionicons name="document-text-outline" size={22} color={cores.rosaForte} />
              </Pressable>
            )}
            <TextInput
              style={estilos.entrada}
              value={texto}
              onChangeText={setTexto}
              placeholder="Escreva sua mensagem..."
              placeholderTextColor={cores.tintaSuave}
              multiline
              maxLength={MAXIMO_CARACTERES}
              accessibilityLabel="Mensagem"
            />
            <Pressable
              onPress={enviar}
              disabled={!texto.trim() || enviando}
              style={[estilos.botaoEnviar, (!texto.trim() || enviando) && estilos.botaoDesabilitado]}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensagem"
              accessibilityState={{ disabled: !texto.trim() || enviando, busy: enviando }}
            >
              {enviando ? <ActivityIndicator color={cores.branco} /> : <Ionicons name="send" size={20} color={cores.branco} />}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Balao({ mensagem, minha }: { mensagem: MensagemChat; minha: boolean }) {
  const autor = minha ? 'Você' : mensagem.remetente === 'equipe' ? 'Equipe BLH' : 'Doadora';
  return (
    <View style={[estilos.balao, minha ? estilos.balaoMeu : estilos.balaoDela]} accessible accessibilityLabel={`${autor}, ${momentoCurto(mensagem.dataEnvio)}: ${mensagem.conteudo}`}>
      <Text style={[estilos.conteudo, minha && estilos.conteudoMeu]}>{mensagem.conteudo}</Text>
      <Text style={[estilos.meta, minha && estilos.metaMinha]}>
        {autor} · {momentoCurto(mensagem.dataEnvio)}
        {/* "Lida" só nas próprias: diz se o outro lado já viu. */}
        {minha && mensagem.lida ? ' · lida' : ''}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.creme },
  lista: { padding: 16, gap: 10, flexGrow: 1 },
  vazio: { textAlign: 'center', fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, marginTop: 40, lineHeight: 20 },
  balao: { maxWidth: '82%', borderRadius: raio.pequeno, paddingVertical: 10, paddingHorizontal: 14, gap: 4 },
  balaoMeu: { alignSelf: 'flex-end', backgroundColor: cores.rosaForte, borderBottomRightRadius: 4 },
  balaoDela: { alignSelf: 'flex-start', backgroundColor: cores.branco, borderWidth: 1, borderColor: cores.borda, borderBottomLeftRadius: 4 },
  conteudo: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, lineHeight: 21 },
  conteudoMeu: { color: cores.branco },
  meta: { fontFamily: fontes.texto, fontSize: 11, color: cores.tintaSuave },
  metaMinha: { color: 'rgba(255,255,255,0.85)', textAlign: 'right' },
  rodape: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 8, borderTopWidth: 1, borderTopColor: cores.borda, backgroundColor: cores.creme },
  linhaEnvio: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  entrada: { flex: 1, minHeight: 48, maxHeight: 140, backgroundColor: cores.campo, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.bordaCampo, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 13, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  botaoIcone: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  botaoEnviar: { width: 48, height: 48, borderRadius: 24, backgroundColor: cores.rosaForte, alignItems: 'center', justifyContent: 'center' },
  botaoDesabilitado: { opacity: 0.45 },
});
