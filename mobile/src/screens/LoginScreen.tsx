import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Mensagem } from '../componentes/Mensagem';
import { useAjusteTeclado } from '../hooks';
import { PropsTela } from '../navegacao';
import { ErroApi } from '../services/api';
import { GOOGLE_DISPONIVEL, obterTokenGoogle } from '../services/google';
import { entrar, entrarComGoogle } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Textos da tela conforme a entrada (doadora ou equipe). É só texto: o perfil de quem entra é
 * decidido pela API.
 */
const TEXTOS = {
  doadora: {
    icone: 'water',
    titulo: 'Bem-vinda ao\nBanco de Leite',
    descricao: 'Entre para acompanhar suas coletas, orientações e o cuidado com cada frasco doado.',
    rotulo: 'E-mail ou CPF',
    exemplo: 'maria@email.com',
    preencha: 'Preencha seu e-mail ou CPF e sua senha.',
  },
  equipe: {
    icone: 'medkit-outline',
    titulo: 'Acesso da equipe',
    descricao: 'Gestão de doadoras, documentos, coletas e indicadores do BLH.',
    rotulo: 'E-mail institucional',
    exemplo: 'equipe@blh.furg.br',
    preencha: 'Preencha o e-mail e a senha da equipe.',
  },
} as const;

/** Tela de login (UC01). */
export function LoginScreen({ navigation, route }: PropsTela<'Login'>) {
  const perfil = route.params?.perfil ?? 'doadora';
  const textos = TEXTOS[perfil];
  // aviso: motivo de uma sessão encerrada.
  const { entrou: onEntrou, aviso } = useSessao();
  const [emailOuCpf, setEmailOuCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [entrandoGoogle, setEntrandoGoogle] = useState(false);
  const ocupado = enviando || entrandoGoogle;
  const [erro, setErro] = useState<string | null>(aviso ?? null);
  const campoSenha = useRef<TextInput>(null);
  const ajusteTeclado = useAjusteTeclado();
  // Indicador de foco (acessibilidade).
  const [focado, setFocado] = useState<'login' | 'senha' | null>(null);

  async function enviar() {
    if (ocupado) return; // evita clique duplo

    // Só confere o preenchimento; o resto é validado pela API.
    if (!emailOuCpf.trim() || !senha) {
      setErro(textos.preencha);
      return;
    }

    setErro(null);
    setEnviando(true);
    try {
      const usuario = await entrar(emailOuCpf, senha);
      onEntrou(usuario);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : 'Ocorreu um erro inesperado. Tente novamente.');
      setEnviando(false);
    }
  }

  /** RF27: com cadastro, entra; sem cadastro, abre o cadastro já com nome e e-mail do Google. */
  async function entrarGoogle() {
    if (ocupado) return;
    setErro(null);
    setEntrandoGoogle(true);
    try {
      const idToken = await obterTokenGoogle();
      if (!idToken) return; // fechou a janela do Google sem escolher conta
      const resultado = await entrarComGoogle(idToken);
      if (resultado.novoCadastro) navigation.navigate('Cadastro', { google: { idToken, nome: resultado.nome, email: resultado.email } });
      else onEntrou(resultado.usuario);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : 'Ocorreu um erro inesperado. Tente novamente.');
    } finally {
      setEntrandoGoogle(false);
    }
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <KeyboardAvoidingView style={estilos.flex} {...ajusteTeclado}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <View style={estilos.cabecalho}>
            <View style={estilos.logo}>
              <Ionicons name={textos.icone} size={28} color={cores.branco} />
            </View>
            <Text style={estilos.sobretitulo}>HU-FURG · RIO GRANDE/RS</Text>
            <Text style={estilos.titulo}>{textos.titulo}</Text>
          </View>
          <Text style={estilos.descricao}>{textos.descricao}</Text>

          <Text style={estilos.rotulo}>{textos.rotulo}</Text>
          <TextInput
            style={[estilos.campo, focado === 'login' && estilos.focado]}
            onFocus={() => setFocado('login')}
            onBlur={() => setFocado(null)}
            value={emailOuCpf}
            onChangeText={setEmailOuCpf}
            placeholder={textos.exemplo}
            placeholderTextColor={cores.tintaSuave}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => campoSenha.current?.focus()}
            editable={!enviando}
            accessibilityLabel={textos.rotulo}
          />

          <Text style={estilos.rotulo}>Senha</Text>
          <View style={[estilos.campoComBotao, focado === 'senha' && estilos.focado]}>
            <TextInput
              ref={campoSenha}
              onFocus={() => setFocado('senha')}
              onBlur={() => setFocado(null)}
              style={[estilos.campo, estilos.flex, estilos.semBorda]}
              value={senha}
              onChangeText={setSenha}
              placeholder="••••••••"
              placeholderTextColor={cores.tintaSuave}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={enviar}
              editable={!enviando}
              accessibilityLabel="Senha"
            />
            <Pressable
              onPress={() => setMostrarSenha((v) => !v)}
              style={estilos.botaoMostrar}
              accessibilityRole="button"
              accessibilityLabel={mostrarSenha ? 'Esconder senha' : 'Mostrar senha'}
            >
              <Text style={estilos.textoMostrar}>{mostrarSenha ? 'Esconder' : 'Mostrar'}</Text>
            </Pressable>
          </View>

          {erro && <Mensagem texto={erro} />}

          <Pressable
            onPress={enviar}
            disabled={ocupado}
            style={({ pressed }) => [estilos.botao, (pressed || enviando) && estilos.botaoPressionado]}
            accessibilityRole="button"
            accessibilityState={{ disabled: ocupado, busy: enviando }}
          >
            {enviando ? <ActivityIndicator color={cores.branco} /> : <Text style={estilos.textoBotao}>Entrar</Text>}
          </Pressable>

          {/* RF27: só para a doadora (a conta da equipe é compartilhada e usa senha) e só no build do app. */}
          {perfil === 'doadora' && GOOGLE_DISPONIVEL && (
            <>
              <View style={estilos.divisor}>
                <View style={estilos.linhaDivisor} />
                <Text style={estilos.textoDivisor}>ou</Text>
                <View style={estilos.linhaDivisor} />
              </View>
              <Pressable
                onPress={entrarGoogle}
                disabled={ocupado}
                style={({ pressed }) => [estilos.botaoGoogle, (pressed || entrandoGoogle) && estilos.botaoPressionado]}
                accessibilityRole="button"
                accessibilityState={{ disabled: ocupado, busy: entrandoGoogle }}
              >
                {entrandoGoogle ? (
                  <ActivityIndicator color={cores.tinta} />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={18} color={cores.tinta} />
                    <Text style={estilos.textoBotaoGoogle}>Entrar com Google</Text>
                  </>
                )}
              </Pressable>
            </>
          )}

          {perfil === 'doadora' ? (
            <>
              <Pressable onPress={() => navigation.navigate('Cadastro')} disabled={ocupado} accessibilityRole="button" style={estilos.criarCadastro}>
                <Text style={estilos.textoCriar}>
                  Ainda não é doadora cadastrada? <Text style={estilos.link}>Criar cadastro</Text>
                </Text>
              </Pressable>
              <Pressable onPress={() => navigation.navigate('PrimeiroAcesso')} disabled={ocupado} accessibilityRole="button" style={estilos.primeiroAcesso}>
                <Text style={estilos.textoCriar}>
                  Já tem cadastro mas nunca acessou o app? <Text style={estilos.link}>Criar senha</Text>
                </Text>
              </Pressable>
              {/* Mesma tela do primeiro acesso: com o código da equipe, a doadora cria uma senha nova. */}
              <Pressable onPress={() => navigation.navigate('PrimeiroAcesso')} disabled={ocupado} accessibilityRole="button" style={estilos.primeiroAcesso}>
                <Text style={estilos.link}>Esqueci minha senha</Text>
              </Pressable>
            </>
          ) : (
            <View style={estilos.avisoEquipe}>
              <Ionicons name="information-circle-outline" size={18} color={cores.tintaSuave} />
              <Text style={estilos.textoAvisoEquipe}>O acesso da equipe é liberado pela coordenação do BLH (conta única, compartilhada pela equipe).</Text>
            </View>
          )}
        </ScrollView>
        <Text style={estilos.rodape}>Seus dados de saúde são protegidos conforme a LGPD.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  flex: { flex: 1 },
  conteudo: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32, width: '100%', maxWidth: 440, alignSelf: 'center' },
  cabecalho: { alignItems: 'center' },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: cores.rosaMedio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sobretitulo: { ...rotuloMaiusculo, marginTop: 16 },
  focado: { borderColor: cores.foco, borderWidth: 2 },
  titulo: {
    fontSize: 27,
    color: cores.tinta,
    textAlign: 'center',
    lineHeight: 34,
    marginTop: 4,
    fontFamily: fontes.titulo,
  },
  descricao: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, lineHeight: 21, marginTop: 12, marginBottom: 24, textAlign: 'center' },
  rotulo: { fontSize: 13, fontFamily: fontes.semiNegrito, color: cores.tinta, marginBottom: 6, marginTop: 10 },
  campo: {
    height: 50,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    borderRadius: raio.pequeno,
    paddingHorizontal: 14,
    fontFamily: fontes.texto, fontSize: 15,
    color: cores.tinta,
  },
  campoComBotao: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    borderRadius: raio.pequeno,
  },
  semBorda: { borderWidth: 0 },
  botaoMostrar: { paddingHorizontal: 14, height: 50, justifyContent: 'center' },
  textoMostrar: { color: cores.rosaForte, fontFamily: fontes.semiNegrito, fontSize: 13 },
  botao: {
    height: 50,
    borderRadius: 999,
    backgroundColor: cores.rosaForte,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  botaoPressionado: { opacity: 0.75 },
  divisor: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  linhaDivisor: { flex: 1, height: 1, backgroundColor: cores.borda },
  textoDivisor: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave },
  botaoGoogle: { height: 50, borderRadius: 999, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.branco, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 18 },
  textoBotaoGoogle: { color: cores.tinta, fontSize: 15, fontFamily: fontes.semiNegrito },
  textoBotao: { color: cores.branco, fontSize: 15, fontFamily: fontes.semiNegrito },
  criarCadastro: { paddingTop: 16, paddingBottom: 6, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  primeiroAcesso: { paddingVertical: 6, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  textoCriar: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center' },
  link: { color: cores.rosaForte, fontFamily: fontes.semiNegrito },
  avisoEquipe: { flexDirection: 'row', gap: 8, backgroundColor: '#ece7f5', borderRadius: raio.pequeno, padding: 12, marginTop: 16 },
  textoAvisoEquipe: { flex: 1, fontFamily: fontes.texto, fontSize: 13, color: cores.tinta, lineHeight: 19 },
  rodape: { textAlign: 'center', fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, paddingBottom: 12, paddingHorizontal: 24 },
});
