import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useSessao, useUsuarioOpcional } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Layout da equipe no navegador do PC (RNF01): barra lateral, conteúdo largo, tabelas e botões
 * compactos. Vale só no navegador, em tela larga e com a equipe logada.
 */

// Abaixo disso, a barra lateral (~250 px) deixa a agenda, de 6 colunas, apertada; a janela
// estreita usa o layout do celular, que se adapta bem a essas larguras.
const LARGURA_MINIMA_PC = 1024;
/** Largura máxima no PC: larga para painel e listas, estreita para formulários. */
const LARGURA_PC = { larga: 1180, estreita: 900 } as const;

export function useModoPC(): boolean {
  // Opcional: também é usado por componentes fora da sessão.
  const usuario = useUsuarioOpcional();
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= LARGURA_MINIMA_PC && usuario?.perfil === 'equipe';
}

/** Centralizado até 900 px no celular; alinhado à esquerda, ao lado da barra, no PC. */
export function useEstiloConteudo(larga = false): ViewStyle {
  const modoPC = useModoPC();
  if (!modoPC) return { width: '100%', maxWidth: LARGURA_PC.estreita, alignSelf: 'center' };
  return { width: '100%', maxWidth: larga ? LARGURA_PC.larga : LARGURA_PC.estreita, alignSelf: 'flex-start', paddingHorizontal: 32 };
}

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Seções da barra lateral. "gestao": ações menos frequentes, num grupo separado embaixo. */
export const SECOES = [
  { rota: 'Inicio', rotulo: 'Painel', icone: 'grid-outline' },
  { rota: 'Coletas', rotulo: 'Agenda de coletas', icone: 'calendar-outline' },
  { rota: 'Doadoras', rotulo: 'Doadoras', icone: 'people-outline' },
  { rota: 'Mensagens', rotulo: 'Mensagens', icone: 'chatbubbles-outline' },
  { rota: 'Relatorios', rotulo: 'Relatórios', icone: 'bar-chart-outline' },
  { rota: 'CadastrarDoadora', rotulo: 'Cadastrar doadora', icone: 'person-add-outline' },
  { rota: 'RelatoriosRota', rotulo: 'Relatório da rota', icone: 'car-outline', grupo: 'gestao' },
  { rota: 'Banner', rotulo: 'Banner de campanha', icone: 'megaphone-outline', grupo: 'gestao' },
  { rota: 'Administradores', rotulo: 'Administradores', icone: 'shield-outline', grupo: 'gestao' },
] as const satisfies readonly { rota: string; rotulo: string; icone: NomeIcone; grupo?: 'gestao' }[];
export type RotaSecao = (typeof SECOES)[number]['rota'];

/** Seção de cada tela, para destacar o item da barra. */
const SECAO_DA_TELA: Record<string, RotaSecao> = {
  Inicio: 'Inicio',
  Coletas: 'Coletas',
  ColetaDetalhe: 'Coletas',
  AgendarColeta: 'Coletas',
  RegistrarColeta: 'Coletas',
  CadastrarDoadora: 'CadastrarDoadora',
  Mensagens: 'Mensagens',
  AvisoGrupo: 'Mensagens',
  Relatorios: 'Relatorios',
  RelatoriosRota: 'RelatoriosRota',
  NovoRelatorioRota: 'RelatoriosRota',
  Banner: 'Banner',
  Administradores: 'Administradores',
};
const secaoDaTela = (tela: string | undefined): RotaSecao => (tela && SECAO_DA_TELA[tela]) || 'Doadoras';

/** Barra lateral da equipe no PC. */
export function BarraLateral({ telaAtual, irPara }: { telaAtual: string | undefined; irPara: (secao: RotaSecao) => void }) {
  const { usuario, encerrar } = useSessao();
  const ativa = secaoDaTela(telaAtual);

  return (
    <ScrollView style={estilos.barra} contentContainerStyle={estilos.barraConteudo} role="navigation">
      <View style={estilos.marca}>
        <Text style={estilos.marcaSobre}>HU-FURG · Rio Grande</Text>
        <Text style={estilos.marcaNome}>Banco de Leite</Text>
        <Text style={estilos.marcaEquipe}>{usuario?.nome ?? 'Equipe'}</Text>
      </View>

      <View style={estilos.itens}>
        {SECOES.map((secao, i) => {
          const marcada = secao.rota === ativa;
          // Título antes do primeiro item do grupo "Gestão".
          const comecaGestao = 'grupo' in secao && !('grupo' in SECOES[i - 1]);
          return (
            <View key={secao.rota}>
              {comecaGestao && <Text style={estilos.grupo}>Gestão</Text>}
              <Pressable
                onPress={() => irPara(secao.rota)}
                style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.item, marcada ? estilos.itemAtivo : hovered && estilos.itemHover]}
                accessibilityRole="link"
                accessibilityState={{ selected: marcada }}
              >
                <Ionicons name={secao.icone} size={19} color={marcada ? cores.branco : cores.tinta} />
                <Text style={[estilos.textoItem, marcada && estilos.textoItemAtivo]}>{secao.rotulo}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={() => void encerrar()}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.item, hovered && estilos.itemHover]}
        accessibilityRole="button"
      >
        <Ionicons name="log-out-outline" size={19} color={cores.tinta} />
        <Text style={estilos.textoItem}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  // ScrollView: em tela baixa a barra rola, em vez de o "Sair da conta" ficar por cima dos últimos itens.
  barra: { width: 248, flexGrow: 0, backgroundColor: cores.branco, borderRightWidth: 1, borderRightColor: cores.borda },
  // flexGrow: 1 no conteúdo mantém o "Sair" no fim da barra quando sobra espaço.
  barraConteudo: { flexGrow: 1, paddingVertical: 24, paddingHorizontal: 14, justifyContent: 'space-between' },
  marca: { paddingHorizontal: 12, paddingBottom: 20, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: cores.borda },
  marcaSobre: { ...rotuloMaiusculo, fontSize: 11 },
  marcaNome: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta, marginTop: 4 },
  marcaEquipe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  // flexGrow (e não flex: 1): a lista cresce para empurrar o "Sair" para baixo, mas nunca fica menor que o conteúdo.
  itens: { flexGrow: 1, gap: 4 },
  grupo: { ...rotuloMaiusculo, fontSize: 11, paddingHorizontal: 12, marginTop: 16, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: raio.pequeno },
  itemAtivo: { backgroundColor: cores.rosaForte },
  itemHover: { backgroundColor: cores.creme },
  textoItem: { fontFamily: fontes.medio, fontSize: 15, color: cores.tinta },
  textoItemAtivo: { color: cores.branco, fontFamily: fontes.semiNegrito },
});

/** Botões empilhados no celular e lado a lado no PC. */
export function GrupoBotoes({ children }: { children: ReactNode }) {
  const modoPC = useModoPC();
  return <View style={modoPC ? estilosGrupo.linha : estilosGrupo.coluna}>{children}</View>;
}

const estilosGrupo = StyleSheet.create({
  coluna: { gap: 10, marginBottom: 12 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 12 },
});
