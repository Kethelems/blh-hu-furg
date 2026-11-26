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
import { AbasDaDoadora, tituloDaAba } from './src/AbasDoadora';
import { Rotas } from './src/navegacao';
import { AgendarColetaScreen, NovaVisitaScreen } from './src/screens/AgendarColetaScreen';
import { BebeScreen } from './src/screens/BebeScreen';
import { ColetaDetalheScreen } from './src/screens/ColetaDetalheScreen';
import { ColetasScreen } from './src/screens/ColetasScreen';
import { AvisoGrupoScreen } from './src/screens/AvisoGrupoScreen';
import { ConversaScreen } from './src/screens/ConversaScreen';
import { MensagensScreen } from './src/screens/MensagensScreen';
import { NotificacoesScreen } from './src/screens/NotificacoesScreen';
import { OrientacoesScreen } from './src/screens/OrientacoesScreen';
import { OrientacaoScreen } from './src/screens/OrientacaoScreen';
import { MetaScreen } from './src/screens/MetaScreen';
import { RelatoriosScreen } from './src/screens/RelatoriosScreen';
import { BannerScreen } from './src/screens/BannerScreen';
import { AdministradoresScreen } from './src/screens/AdministradoresScreen';
import { NovoRelatorioRotaScreen } from './src/screens/NovoRelatorioRotaScreen';
import { RelatoriosRotaScreen } from './src/screens/RelatoriosRotaScreen';
import { InformarDisponibilidadeScreen } from './src/screens/InformarDisponibilidadeScreen';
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
import { PrimeiroAcessoScreen } from './src/screens/PrimeiroAcessoScreen';
import { SaudeScreen } from './src/screens/SaudeScreen';
import { VerDocumentoScreen } from './src/screens/VerDocumentoScreen';
import { ErroApi, definirAoEncerrarSessao } from './src/services/api';
import { buscarUsuarioLogado, sair } from './src/services/sessao';
import { SessaoProvider, useSessao } from './src/sessao/SessaoContext';
import { cores } from './src/theme';
import { Usuario } from './src/tipos';
import { fontes } from './src/tipografia';
import './src/estiloWeb';

/**
 * Ao abrir, confere o token guardado: válido, entra direto; 401/403, apaga e mostra o login com o
 * motivo; sem conexão, oferece tentar de novo sem deslogar.
 */
type Inicio = { tipo: 'verificando' } | { tipo: 'pronto'; usuario: Usuario | null; aviso?: string } | { tipo: 'falhou'; mensagem: string };

export default function App() {
  // Se as fontes falharem, o app segue com a fonte do sistema.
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
// Cabeçalho do protótipo em todas as telas.
const cabecalho = { header: (props: NativeStackHeaderProps) => <Cabecalho {...props} /> };

/** As telas disponíveis dependem de quem está logado; quando a sessão muda, a navegação é recriada. */
function Navegacao({ avisoInicial }: { avisoInicial?: string }) {
  const { usuario, aviso, encerrar } = useSessao();

  useEffect(() => {
    if (avisoInicial) void encerrar(avisoInicial);
    // Chamadas que recebem 401/403 de sessão encerrada caem aqui.
    definirAoEncerrarSessao((motivo) => void encerrar(motivo));
  }, []); // só ao montar

  // Equipe no PC (RNF01): a barra lateral fica fora da pilha de telas, por isso usa uma referência à navegação.
  const navegacao = useNavigationContainerRef<Rotas>();
  const [telaAtual, setTelaAtual] = useState<string>();
  const modoPC = useModoPC();
  const atualizarTelaAtual = () => setTelaAtual(navegacao.getCurrentRoute()?.name);

  /** Abre a seção do início, sem acumular telas no "voltar". */
  function irParaSecao(secao: RotaSecao) {
    if (!navegacao.isReady()) return;
    navegacao.reset(secao === 'Inicio' ? { index: 0, routes: [{ name: 'Inicio' }] } : { index: 1, routes: [{ name: 'Inicio' }, { name: secao }] });
  }

  // RNF01: no navegador, só a interface da equipe.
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
        // No navegador, começa no login da equipe.
        initialRouteName={usuario ? (usuario.perfil === 'doadora' ? 'Abas' : 'Inicio') : aviso || NA_WEB ? 'Login' : 'BoasVindas'}
      >
        {usuario === null ? (
          <>
            <Pilha.Screen name="BoasVindas" component={BoasVindasScreen} options={{ headerShown: false }} />
            <Pilha.Screen name="Login" component={LoginScreen} options={{ title: '' }} initialParams={NA_WEB ? { perfil: 'equipe' } : undefined} />
            <Pilha.Screen name="Cadastro" component={CadastroScreen} options={{ title: 'Criar cadastro' }} />
            <Pilha.Screen name="PrimeiroAcesso" component={PrimeiroAcessoScreen} options={{ title: 'Criar senha' }} />
          </>
        ) : (
          <>
            {/* Doadora: abas embaixo (Início, Coletas, Mensagens, Perfil). Equipe: painel. */}
            {usuario.perfil === 'doadora' ? (
              <Pilha.Screen name="Abas" component={AbasDaDoadora} options={({ route }) => ({ title: tituloDaAba(route) })} />
            ) : (
              <Pilha.Screen name="Inicio" component={HomeScreen} options={{ title: 'Banco de Leite HU-FURG' }} />
            )}
            <Pilha.Screen name="EditarDados" component={EditarDadosScreen} options={{ title: 'Dados pessoais e endereço' }} />
            <Pilha.Screen name="Saude" component={SaudeScreen} options={{ title: 'Dados de saúde' }} />
            <Pilha.Screen name="Bebes" component={BebesScreen} options={{ title: 'Bebês' }} />
            <Pilha.Screen name="Bebe" component={BebeScreen} options={({ route }) => ({ title: route.params.lactenteId !== undefined ? 'Editar bebê' : 'Adicionar bebê' })} />
            <Pilha.Screen name="Documentos" component={DocumentosScreen} options={{ title: 'Documentos e exames' }} />
            <Pilha.Screen name="VerDocumento" component={VerDocumentoScreen} options={{ title: 'Documento' }} />
            <Pilha.Screen name="ColetaDetalhe" component={ColetaDetalheScreen} options={{ title: 'Coleta' }} />
            <Pilha.Screen name="Conversa" component={ConversaScreen} options={({ route }) => ({ title: route.params.nome ?? 'Fale com a equipe' })} />
            {usuario.perfil === 'doadora' && (
              <>
                <Pilha.Screen name="InformarDisponibilidade" component={InformarDisponibilidadeScreen} options={{ title: 'Informar disponibilidade' }} />
                <Pilha.Screen name="Notificacoes" component={NotificacoesScreen} options={{ title: 'Notificações' }} />
                <Pilha.Screen name="Orientacoes" component={OrientacoesScreen} options={{ title: 'Orientações' }} />
                <Pilha.Screen name="Orientacao" component={OrientacaoScreen} options={{ title: 'Orientação' }} />
                <Pilha.Screen name="Meta" component={MetaScreen} options={{ title: 'Meta do mês' }} />
              </>
            )}
            {/* Telas da equipe: para a doadora, nem existem. */}
            {usuario.perfil === 'equipe' && (
              <>
                <Pilha.Screen name="Doadoras" component={DoadorasScreen} options={({ route }) => ({ title: route.params?.paraMensagem ? 'Nova mensagem' : 'Doadoras' })} />
                <Pilha.Screen name="DoadoraDetalhe" component={DoadoraDetalheScreen} options={{ title: 'Cadastro da doadora' }} />
                <Pilha.Screen name="CadastrarDoadora" component={CadastrarDoadoraScreen} options={{ title: 'Cadastrar doadora' }} />
                <Pilha.Screen name="Coletas" component={ColetasScreen} options={({ route }) => ({ title: route.params?.doadoraId ? 'Coletas da doadora' : 'Agenda de coletas' })} />
                <Pilha.Screen name="AgendarColeta" component={AgendarColetaScreen} options={{ title: 'Agendar coleta' }} />
                <Pilha.Screen name="NovaVisita" component={NovaVisitaScreen} options={{ title: 'Agendar visita' }} />
                <Pilha.Screen name="RegistrarColeta" component={RegistrarColetaScreen} options={{ title: 'Registrar coleta' }} />
                <Pilha.Screen name="Mensagens" component={MensagensScreen} options={{ title: 'Mensagens' }} />
                <Pilha.Screen name="AvisoGrupo" component={AvisoGrupoScreen} options={{ title: 'Aviso para um grupo' }} />
                <Pilha.Screen name="Relatorios" component={RelatoriosScreen} options={{ title: 'Relatórios' }} />
                <Pilha.Screen name="Banner" component={BannerScreen} options={{ title: 'Banner de campanha' }} />
                <Pilha.Screen name="RelatoriosRota" component={RelatoriosRotaScreen} options={{ title: 'Relatórios da rota' }} />
                <Pilha.Screen name="NovoRelatorioRota" component={NovoRelatorioRotaScreen} options={{ title: 'Relatório da rota' }} />
                <Pilha.Screen name="Administradores" component={AdministradoresScreen} options={{ title: 'Cadastrar administrador' }} />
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
