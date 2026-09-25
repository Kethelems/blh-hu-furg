import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PropsTela } from '../navegacao';
import { ErroApi } from '../services/api';
import { entrar } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';

/**
 * Tela "Entrar" (UC01), baseada no protótipo.
 *
 * Não tem seletor "Doadora / Equipe BLH" como no protótipo: o perfil vem da API, conforme a
 * tabela em que a conta existe. Um seletor na tela só confundiria, porque o app não decide perfil
 * (docs/convencoes-tecnicas.md: toda permissão é reforçada no backend).
 */
export function LoginScreen({ navigation }: PropsTela<'Login'>) {
  // aviso = motivo de uma sessão encerrada (ex.: expirou, cadastro inativado).
  const { entrou: onEntrou, aviso } = useSessao();
  const [emailOuCpf, setEmailOuCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // Erros da API chegam prontos para exibir: 401 (senha), 403 (cadastro inativo), 429 (muitas tentativas).
  const [erro, setErro] = useState<string | null>(aviso ?? null);
  const campoSenha = useRef<TextInput>(null);

  async function enviar() {
    if (enviando) return; // evita login duplicado com dois toques rápidos

    // Checagem só de preenchimento, para responder na hora. O resto quem valida é a API.
    if (!emailOuCpf.trim() || !senha) {
      setErro('Preencha seu e-mail ou CPF e sua senha.');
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

  return (
    // edges bottom: o topo já é tratado pelo cabeçalho da navegação (seta de voltar).
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <KeyboardAvoidingView style={estilos.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <View style={estilos.cabecalho}>
            <View style={estilos.logo}>
              <Text style={estilos.gota}>💧</Text>
            </View>
            <Text style={estilos.sobretitulo}>HU-FURG · RIO GRANDE/RS</Text>
            <Text style={estilos.titulo}>Bem-vinda ao{'\n'}Banco de Leite</Text>
          </View>
          <Text style={estilos.descricao}>
            Entre para acompanhar suas coletas, orientações e o cuidado com cada frasco doado.
          </Text>

          <Text style={estilos.rotulo}>E-mail ou CPF</Text>
          <TextInput
            style={estilos.campo}
            value={emailOuCpf}
            onChangeText={setEmailOuCpf}
            placeholder="maria@email.com"
            placeholderTextColor={cores.tintaSuave}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => campoSenha.current?.focus()}
            editable={!enviando}
            accessibilityLabel="E-mail ou CPF"
          />

          <Text style={estilos.rotulo}>Senha</Text>
          <View style={estilos.campoComBotao}>
            <TextInput
              ref={campoSenha}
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

          {erro && (
            <View style={estilos.caixaErro} accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Text style={estilos.textoErro}>{erro}</Text>
            </View>
          )}

          <Pressable
            onPress={enviar}
            disabled={enviando}
            style={({ pressed }) => [estilos.botao, (pressed || enviando) && estilos.botaoPressionado]}
            accessibilityRole="button"
            accessibilityState={{ disabled: enviando, busy: enviando }}
          >
            {enviando ? <ActivityIndicator color={cores.branco} /> : <Text style={estilos.textoBotao}>Entrar</Text>}
          </Pressable>

          <Pressable onPress={() => navigation.navigate('Cadastro')} disabled={enviando} accessibilityRole="button" style={estilos.criarCadastro}>
            <Text style={estilos.textoCriar}>
              Ainda não é doadora cadastrada? <Text style={estilos.link}>Criar cadastro</Text>
            </Text>
          </Pressable>
        </ScrollView>
        <Text style={estilos.rodape}>Seus dados de saúde são protegidos conforme a LGPD.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  flex: { flex: 1 },
  conteudo: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32 },
  cabecalho: { alignItems: 'center' },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: cores.rosaMedio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gota: { fontSize: 26 },
  sobretitulo: { marginTop: 16, fontSize: 11, letterSpacing: 1.3, color: cores.tintaSuave },
  titulo: {
    fontSize: 27,
    fontWeight: '600',
    color: cores.tinta,
    textAlign: 'center',
    lineHeight: 34,
    marginTop: 4,
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif' }),
  },
  descricao: { fontSize: 14, color: cores.tintaSuave, lineHeight: 21, marginTop: 12, marginBottom: 24, textAlign: 'center' },
  rotulo: { fontSize: 13, fontWeight: '600', color: cores.tinta, marginBottom: 6, marginTop: 10 },
  campo: {
    height: 50,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.pequeno,
    paddingHorizontal: 14,
    fontSize: 15,
    color: cores.tinta,
  },
  campoComBotao: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.pequeno,
  },
  semBorda: { borderWidth: 0 },
  botaoMostrar: { paddingHorizontal: 14, height: 50, justifyContent: 'center' },
  textoMostrar: { color: cores.rosaForte, fontWeight: '600', fontSize: 13 },
  caixaErro: { backgroundColor: cores.erroFundo, borderRadius: raio.pequeno, padding: 12, marginTop: 16 },
  textoErro: { color: cores.rosaForte, fontSize: 14, lineHeight: 20 },
  botao: {
    height: 50,
    borderRadius: 999,
    backgroundColor: cores.rosaForte,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  botaoPressionado: { opacity: 0.75 },
  textoBotao: { color: cores.branco, fontSize: 15, fontWeight: '600' },
  criarCadastro: { paddingVertical: 16, alignItems: 'center' },
  textoCriar: { fontSize: 14, color: cores.tintaSuave, textAlign: 'center' },
  link: { color: cores.rosaForte, fontWeight: '600' },
  rodape: { textAlign: 'center', fontSize: 12, color: cores.tintaSuave, paddingBottom: 12, paddingHorizontal: 24 },
});
