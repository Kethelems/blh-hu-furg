import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute, RouteProp } from '@react-navigation/native';
import { ComponentProps, ComponentType } from 'react';
import { AbasDoadora as Abas, PropsTela, Rotas } from './navegacao';
import { ConversaScreen } from './screens/ConversaScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MeuCadastroScreen } from './screens/MeuCadastroScreen';
import { MinhasColetasScreen } from './screens/MinhasColetasScreen';
import { useSessao } from './sessao/SessaoContext';
import { cores } from './theme';
import { fontes } from './tipografia';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/**
 * Abas da doadora, como no protótipo: Início, Coletas, Mensagens e Perfil. Ficam dentro da pilha
 * principal: telas como "Detalhe da coleta" abrem por cima das abas, com "voltar".
 */
const Aba = createBottomTabNavigator<Abas>();

const ABAS: Record<keyof Abas, { titulo: string; rotulo: string; icone: NomeIcone; iconeAtivo: NomeIcone }> = {
  AbaInicio: { titulo: 'Banco de Leite HU-FURG', rotulo: 'Início', icone: 'home-outline', iconeAtivo: 'home' },
  AbaColetas: { titulo: 'Minhas coletas', rotulo: 'Coletas', icone: 'calendar-outline', iconeAtivo: 'calendar' },
  AbaMensagens: { titulo: 'Fale com a equipe', rotulo: 'Mensagens', icone: 'chatbubbles-outline', iconeAtivo: 'chatbubbles' },
  AbaPerfil: { titulo: 'Meu cadastro', rotulo: 'Perfil', icone: 'person-outline', iconeAtivo: 'person' },
};

/** Título do cabeçalho da pilha conforme a aba aberta. */
export function tituloDaAba(route: RouteProp<Rotas, 'Abas'>): string {
  const aba = (getFocusedRouteNameFromRoute(route) ?? 'AbaInicio') as keyof Abas;
  return ABAS[aba].titulo;
}

/*
  As telas foram feitas para a pilha e continuam iguais: dentro da aba, "navigate" para uma tela
  da pilha (ex.: ColetaDetalhe) sobe para a pilha sozinho. O cast só ajusta o tipo das props.
*/
const comoAba = <Nome extends keyof Rotas>(Tela: ComponentType<PropsTela<Nome>>) => Tela as unknown as ComponentType<BottomTabScreenProps<Abas>>;

/** Conversa da própria doadora: o id vem da sessão. */
function MensagensDaDoadora(props: BottomTabScreenProps<Abas, 'AbaMensagens'>) {
  const { usuario } = useSessao();
  const Conversa = ConversaScreen as unknown as ComponentType<{ navigation: unknown; route: { key: string; name: string; params: { doadoraId: number } } }>;
  return <Conversa navigation={props.navigation} route={{ ...props.route, params: { doadoraId: usuario!.id } }} />;
}

export function AbasDaDoadora() {
  return (
    <Aba.Navigator
      screenOptions={({ route }) => ({
        headerShown: false, // o cabeçalho é o da pilha (com o título da aba aberta)
        tabBarActiveTintColor: cores.rosaForte,
        tabBarInactiveTintColor: cores.tintaSuave,
        tabBarStyle: { backgroundColor: cores.branco, borderTopColor: cores.borda },
        tabBarHideOnKeyboard: true, // com o teclado aberto, a barra só ocuparia espaço (ex.: no chat)
        tabBarLabelStyle: { fontFamily: fontes.medio, fontSize: 12 },
        tabBarLabel: ABAS[route.name].rotulo,
        tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? ABAS[route.name].iconeAtivo : ABAS[route.name].icone} size={size} color={color} />,
      })}
    >
      <Aba.Screen name="AbaInicio" component={comoAba<'Inicio'>(HomeScreen)} />
      <Aba.Screen name="AbaColetas" component={comoAba<'MinhasColetas'>(MinhasColetasScreen)} />
      <Aba.Screen name="AbaMensagens" component={MensagensDaDoadora} />
      <Aba.Screen name="AbaPerfil" component={comoAba<'MeuCadastro'>(MeuCadastroScreen)} />
    </Aba.Navigator>
  );
}
