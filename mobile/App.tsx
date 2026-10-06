import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { Fraunces_400Regular, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { NativeStackHeaderProps, createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Cabecalho } from './src/componentes/Cabecalho';
import { BarraLateral, RotaSecao, useModoPC } from './src/componentes/LayoutWeb';
import { Carregando, ErroAoCarregar } from './src/componentes/Tela';
import { Rotas } from './src/navegacao';
import { AgendarColetaScreen, NovaVisitaScreen } from './src/screens/AgendarColetaScreen';
import { BebeScreen } from './src/screens/BebeScreen';
import { ColetaDetalheScreen } from './src/screens/ColetaDetalheScreen';
import { ColetasScreen } from './src/screens/ColetasScreen';
import { InformarDisponibilidadeScreen } from './src/screens/InformarDisponibilidadeScreen';
import { MinhasColetasScreen } from './src/screens/MinhasColetasScreen';
import { RegistrarColetaScreen } from './src/screens/RegistrarColetaScreen';
import { BebesScreen } from './src/screens/BebesScreen';
import { BoasVindasScreen } from './src/screens/BoasVindasScreen';
import { CadastrarDoadoraScreen, CadastroScreen } from './src/screens/CadastroScreen';
import { DoadoraDetalheScreen } from './src/screens/DoadoraDetalheScreen';
import { DoadorasScreen } from './src/screens/DoadorasScreen';
import { DocumentosScreen } from './src/screens/DocumentosScreen';
import { EditarDadosScreen } from './src/screens/EditarDadosScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MeuCadastroScreen } from './src/screens/MeuCadastroScreen';
import { PrimeiroAcessoScreen } from './src/screens/PrimeiroAcessoScreen';
import { SaudeScreen } from './src/screens/SaudeScreen';
import { VerDocumentoScreen } from './src/screens/VerDocumentoScreen';
import { ErroApi, definirAoEncerrarSessao } from './src/services/api';
import { buscarUsuarioLogado, sair } from './src/services/sessao';
import { SessaoProvider, useSessao } from './src/sessao/SessaoContext';
import { cores } from './src/theme';
import { Usuario } from './src/tipos';
import { fontes } from './src/tipografia';

/**
 * Ao abrir o app, se já existe token guardado, pergunta à API quem é o usuário:
 * - token válido → entra direto (não precisa digitar a senha de novo);
 * - 401/403 (token vencido ou cadastro inativo) → apaga o token e mostra o Login com o motivo;
 * - sem conexão ou erro do servidor → aviso com "Tentar de novo", SEM apagar o token.
 *   Cair a internet não é motivo para deslogar a pessoa.
 */
type Inicio = { tipo: 'verificando' } | { tipo: 'pronto'; usuario: Usuario | null; aviso?: string } | { tipo: 'falhou'; mensagem: string };

export default function App() {
  // Fontes do protótipo (embutidas no app). Se falharem, o app segue com a fonte do sistema.
  const [fontesProntas, erroFontes] = useFonts({
    Fraunces_400Regular,
    Fraunces_600SemiBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  const [inicio, setInicio] = useState<Inicio>({ tipo: 'verificando' });

  const verificarSessao = useCallback(async () => {
    setInicio({ tipo: 'verificando' });
    try {
      setInicio({ tipo: 'pronto', usuario: await buscarUsuarioLogado() });
    } catch (e) {
      if (e instanceof ErroApi && (e.status === 401 || e.status === 403)) {
        await sair();
        setInicio({ tipo: 'pronto', usuario: null, aviso: e.status === 403 ? e.message : undefined });
        return;
      }
      setInicio({ tipo: 'falhou', mensagem: e instanceof ErroApi ? e.message : 'Ocorreu um erro inesperado. Tente novamente.' });
    }
  }, []);

  useEffect(() => {
    void verificarSessao();
  }, [verificarSessao]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {(inicio.tipo === 'verificando' || (!fontesProntas && !erroFontes)) && <Carregando />}
      {inicio.tipo === 'falhou' && <ErroAoCarregar mensagem={inicio.mensagem} aoTentarDeNovo={verificarSessao} />}
      {inicio.tipo === 'pronto' && (fontesProntas || erroFontes) && (
        <SessaoProvider inicial={inicio.usuario}>
          <Navegacao avisoInicial={inicio.aviso} />
        </SessaoProvider>
      )}
    </SafeAreaProvider>
  );
}

const Pilha = createNativeStackNavigator<Rotas>();
const NA_WEB = Platform.OS === 'web';

/** Doadora que entrou pelo navegador: a interface dela é só para celular (RNF01). */
function DoadoraNoNavegador({ aoSair }: { aoSair: () => void }) {
  return (
    <View style={estilos.centro}>
      <Text style={estilos.titulo}>Use o app no celular</Text>
      <Text style={estilos.texto}>A área da doadora funciona pelo aplicativo do Banco de Leite no celular. No computador, o acesso é da equipe do BLH.</Text>
      <Pressable onPress={aoSair} style={estilos.botao} accessibilityRole="button">
        <Text style={estilos.textoBotao}>Sair</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: cores.creme },
  layoutPC: { flex: 1, flexDirection: 'row', backgroundColor: cores.creme },
  flex: { flex: 1 },
  titulo: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta },
  texto: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, textAlign: 'center', maxWidth: 420, lineHeight: 22 },
  botao: { marginTop: 8, backgroundColor: cores.rosaForte, borderRadius: 999, paddingHorizontal: 28, minHeight: 48, justifyContent: 'center' },
  textoBotao: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.branco },
});

const tema = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: cores.creme, primary: cores.rosaForte, text: cores.tinta } };
// Cabeçalho do protótipo (seta no círculo creme) em todas as telas; ver componentes/Cabecalho.tsx.
const cabecalho = { header: (props: NativeStackHeaderProps) => <Cabecalho {...props} /> };

/**
 * O conjunto de telas depende de quem está logado. Quando a sessão muda (entrar, sair,
 * sessão expirada), a navegação troca inteira. Não existe tela logada acessível sem sessão,
 * e mesmo que existisse, a API recusaria sem token.
 */
function Navegacao({ avisoInicial }: { avisoInicial?: string }) {
  const { usuario, aviso, encerrar } = useSessao();

  useEffect(() => {
    if (avisoInicial) void encerrar(avisoInicial);
    // Qualquer chamada autenticada que receber 401/403 de sessão encerrada cai aqui.
    definirAoEncerrarSessao((motivo) => void encerrar(motivo));
  }, []); // só ao montar: avisoInicial e encerrar não mudam depois disso

  // PC da equipe (RNF01): barra lateral fixa ao lado das telas. A navegação é acessada por uma
  // referência, porque a barra fica FORA da pilha de telas (ela não é uma tela).
  const navegacao = useNavigationContainerRef<Rotas>();
  const [telaAtual, setTelaAtual] = useState<string>();
  const modoPC = useModoPC();
  const atualizarTelaAtual = () => setTelaAtual(navegacao.getCurrentRoute()?.name);

  /** Clicar numa seção volta ao início dela (sem acumular telas no "voltar"), como em sistema web. */
  function irParaSecao(secao: RotaSecao) {
    if (!navegacao.isReady()) return;
    navegacao.reset(secao === 'Inicio' ? { index: 0, routes: [{ name: 'Inicio' }] } : { index: 1, routes: [{ name: 'Inicio' }, { name: secao }] });
  }

  // RNF01: no navegador (PC), só a interface da EQUIPE. A da doadora é exclusiva do celular.
  if (NA_WEB && usuario?.perfil === 'doadora') return <DoadoraNoNavegador aoSair={() => void encerrar()} />;

  /*
    key: ao entrar ou sair, a pilha é recriada do zero (não sobra tela da sessão anterior
    para o "voltar"). Deslogado começa na boas-vindas, exceto quando a sessão caiu com um
    aviso (ex.: cadastro inativado): aí abre direto no Login, onde o motivo aparece.
  */
  const pilha = (
      <Pilha.Navigator
        key={usuario ? 'logado' : 'deslogado'}
        screenOptions={cabecalho}
        // No navegador (PC), começa direto no acesso da equipe (RNF01).
        initialRouteName={usuario ? 'Inicio' : aviso || NA_WEB ? 'Login' : 'BoasVindas'}
      >
        {usuario === null ? (
          <>
            <Pilha.Screen name="BoasVindas" component={BoasVindasScreen} options={{ headerShown: false }} />
            <Pilha.Screen name="Login" component={LoginScreen} options={{ title: '' }} initialParams={NA_WEB ? { perfil: 'equipe' } : undefined} />
            <Pilha.Screen name="Cadastro" component={CadastroScreen} options={{ title: 'Criar cadastro' }} />
            <Pilha.Screen name="PrimeiroAcesso" component={PrimeiroAcessoScreen} options={{ title: 'Primeiro acesso' }} />
          </>
        ) : (
          <>
            <Pilha.Screen name="Inicio" component={HomeScreen} options={{ title: 'Banco de Leite HU-FURG' }} />
            <Pilha.Screen name="MeuCadastro" component={MeuCadastroScreen} options={{ title: 'Meu cadastro' }} />
            <Pilha.Screen name="EditarDados" component={EditarDadosScreen} options={{ title: 'Dados pessoais e endereço' }} />
            <Pilha.Screen name="Saude" component={SaudeScreen} options={{ title: 'Dados de saúde' }} />
            <Pilha.Screen name="Bebes" component={BebesScreen} options={{ title: 'Bebês' }} />
            <Pilha.Screen name="Bebe" component={BebeScreen} options={({ route }) => ({ title: route.params.lactenteId !== undefined ? 'Editar bebê' : 'Adicionar bebê' })} />
            <Pilha.Screen name="Documentos" component={DocumentosScreen} options={{ title: 'Documentos e exames' }} />
            <Pilha.Screen name="VerDocumento" component={VerDocumentoScreen} options={{ title: 'Documento' }} />
            <Pilha.Screen name="ColetaDetalhe" component={ColetaDetalheScreen} options={{ title: 'Coleta' }} />
            {usuario.perfil === 'doadora' && (
              <>
                <Pilha.Screen name="MinhasColetas" component={MinhasColetasScreen} options={{ title: 'Minhas coletas' }} />
                <Pilha.Screen name="InformarDisponibilidade" component={InformarDisponibilidadeScreen} options={{ title: 'Informar disponibilidade' }} />
              </>
            )}
            {/* Telas só da equipe: para a doadora, elas nem existem na navegação (e a API também recusaria). */}
            {usuario.perfil === 'equipe' && (
              <>
                <Pilha.Screen name="Doadoras" component={DoadorasScreen} options={{ title: 'Doadoras' }} />
                <Pilha.Screen name="DoadoraDetalhe" component={DoadoraDetalheScreen} options={{ title: 'Cadastro da doadora' }} />
                <Pilha.Screen name="CadastrarDoadora" component={CadastrarDoadoraScreen} options={{ title: 'Cadastrar doadora' }} />
                <Pilha.Screen name="Coletas" component={ColetasScreen} options={({ route }) => ({ title: route.params?.doadoraId ? 'Coletas da doadora' : 'Agenda de coletas' })} />
                <Pilha.Screen name="AgendarColeta" component={AgendarColetaScreen} options={{ title: 'Agendar coleta' }} />
                <Pilha.Screen name="NovaVisita" component={NovaVisitaScreen} options={{ title: 'Agendar visita' }} />
                <Pilha.Screen name="RegistrarColeta" component={RegistrarColetaScreen} options={{ title: 'Registrar coleta' }} />
              </>
            )}
          </>
        )}
      </Pilha.Navigator>
  );

  return (
    <NavigationContainer ref={navegacao} theme={tema} onReady={atualizarTelaAtual} onStateChange={atualizarTelaAtual}>
      {modoPC && usuario ? (
        <View style={estilos.layoutPC}>
          <BarraLateral telaAtual={telaAtual} irPara={irParaSecao} />
          <View style={estilos.flex}>{pilha}</View>
        </View>
      ) : (
        pilha
      )}
    </NavigationContainer>
  );
}
