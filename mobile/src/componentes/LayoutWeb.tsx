import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useSessao, useUsuarioOpcional } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Layout de SISTEMA WEB para a equipe no PC (RNF01), com a mesma base de código do celular
 * (Expo for Web). Só vale no navegador, em tela larga e com a equipe logada; no celular,
 * nada muda. A regra fica aqui, num lugar só, para nenhuma tela repetir essa verificação.
 */

/** A partir desta largura, o navegador ganha barra lateral, tabelas e botões compactos. */
const LARGURA_MINIMA_PC = 900;
/** Largura máxima do conteúdo no PC: painel e listas usam a larga; formulários, a estreita (linha curta lê melhor). */
export const LARGURA_PC = { larga: 1180, estreita: 900 } as const;

export function useModoPC(): boolean {
  // Opcional: o modo PC também é consultado por componentes que aparecem fora da sessão.
  const usuario = useUsuarioOpcional();
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= LARGURA_MINIMA_PC && usuario?.perfil === 'equipe';
}

/**
 * Como o conteúdo se posiciona: no celular/tela estreita, centralizado até 900 px (como antes);
 * no PC, alinhado à esquerda, ao lado da barra lateral, como em sistema web.
 */
export function useEstiloConteudo(larga = false): ViewStyle {
  const modoPC = useModoPC();
  if (!modoPC) return { width: '100%', maxWidth: LARGURA_PC.estreita, alignSelf: 'center' };
  return { width: '100%', maxWidth: larga ? LARGURA_PC.larga : LARGURA_PC.estreita, alignSelf: 'flex-start', paddingHorizontal: 32 };
}

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Seções da barra lateral: a tela de entrada de cada uma. */
export const SECOES = [
  { rota: 'Inicio', rotulo: 'Painel', icone: 'grid-outline' },
  { rota: 'Coletas', rotulo: 'Agenda de coletas', icone: 'calendar-outline' },
  { rota: 'Doadoras', rotulo: 'Doadoras', icone: 'people-outline' },
  { rota: 'CadastrarDoadora', rotulo: 'Cadastrar doadora', icone: 'person-add-outline' },
] as const satisfies readonly { rota: string; rotulo: string; icone: NomeIcone }[];
export type RotaSecao = (typeof SECOES)[number]['rota'];

/** A qual seção cada tela pertence (para destacar o item certo da barra). */
const SECAO_DA_TELA: Record<string, RotaSecao> = {
  Inicio: 'Inicio',
  Coletas: 'Coletas',
  ColetaDetalhe: 'Coletas',
  AgendarColeta: 'Coletas',
  RegistrarColeta: 'Coletas',
  CadastrarDoadora: 'CadastrarDoadora',
};
export const secaoDaTela = (tela: string | undefined): RotaSecao => (tela && SECAO_DA_TELA[tela]) || 'Doadoras';

/** Barra lateral fixa da equipe no PC: marca, seções e "Sair". */
export function BarraLateral({ telaAtual, irPara }: { telaAtual: string | undefined; irPara: (secao: RotaSecao) => void }) {
  const { usuario, encerrar } = useSessao();
  const ativa = secaoDaTela(telaAtual);

  return (
    <View style={estilos.barra} role="navigation">
      <View style={estilos.marca}>
        <Text style={estilos.marcaSobre}>HU-FURG · Rio Grande</Text>
        <Text style={estilos.marcaNome}>Banco de Leite</Text>
        <Text style={estilos.marcaEquipe}>{usuario?.nome ?? 'Equipe'}</Text>
      </View>

      <View style={estilos.itens}>
        {SECOES.map((secao) => {
          const marcada = secao.rota === ativa;
          return (
            <Pressable
              key={secao.rota}
              onPress={() => irPara(secao.rota)}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.item, marcada ? estilos.itemAtivo : hovered && estilos.itemHover]}
              accessibilityRole="link"
              accessibilityState={{ selected: marcada }}
            >
              <Ionicons name={secao.icone} size={19} color={marcada ? cores.branco : cores.tinta} />
              <Text style={[estilos.textoItem, marcada && estilos.textoItemAtivo]}>{secao.rotulo}</Text>
            </Pressable>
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
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { width: 248, backgroundColor: cores.branco, borderRightWidth: 1, borderRightColor: cores.borda, paddingVertical: 24, paddingHorizontal: 14, justifyContent: 'space-between' },
  marca: { paddingHorizontal: 12, paddingBottom: 20, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: cores.borda },
  marcaSobre: { ...rotuloMaiusculo, fontSize: 11 },
  marcaNome: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta, marginTop: 4 },
  marcaEquipe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  itens: { flex: 1, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: raio.pequeno },
  itemAtivo: { backgroundColor: cores.rosaForte },
  itemHover: { backgroundColor: cores.creme },
  textoItem: { fontFamily: fontes.medio, fontSize: 15, color: cores.tinta },
  textoItemAtivo: { color: cores.branco, fontFamily: fontes.semiNegrito },
});

/** Botões de ação: empilhados no celular (largura toda, fácil de tocar); lado a lado no PC. */
export function GrupoBotoes({ children }: { children: ReactNode }) {
  const modoPC = useModoPC();
  return <View style={modoPC ? estilosGrupo.linha : estilosGrupo.coluna}>{children}</View>;
}

const estilosGrupo = StyleSheet.create({
  coluna: { gap: 10, marginBottom: 12 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 12 },
});
