import { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ListaPaginada as EstadoLista } from '../hooks';
import { CorSelo, cores, raio, selos } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';
import { Botao } from './Botao';
import { useEstiloConteudo } from './LayoutWeb';
import { ErroAoCarregar } from './Tela';

/**
 * Peças das telas de lista da equipe (doadoras e agenda de coletas): topo com busca e abas, e a
 * lista paginada com todos os estados (carregando, erro, vazia, carregando mais).
 */

/** Topo da lista (busca, abas, filtros), com a mesma largura da lista. */
export function TopoLista({ children }: { children: ReactNode }) {
  return <View style={[estilos.topo, useEstiloConteudo(true)]}>{children}</View>;
}

export function CampoBusca({ valor, aoMudar, placeholder, rotulo }: { valor: string; aoMudar: (texto: string) => void; placeholder: string; rotulo: string }) {
  return (
    <TextInput
      style={estilos.busca}
      value={valor}
      onChangeText={aoMudar}
      placeholder={placeholder}
      placeholderTextColor={cores.tintaSuave}
      accessibilityLabel={rotulo}
      returnKeyType="search"
    />
  );
}

/** Abas de filtro na cor da situação. A ativa ganha borda e negrito (no protótipo não dava para distinguir). */
export function AbasFiltro<A extends { chave: string; rotulo: string; cor: CorSelo }>({ abas, ativa, aoMudar }: { abas: readonly A[]; ativa: A; aoMudar: (aba: A) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas}>
      {abas.map((a) => {
        const marcada = a.chave === ativa.chave;
        return (
          <Pressable
            key={a.chave}
            onPress={() => aoMudar(a)}
            hitSlop={4} // área de toque de 48 px
            style={[estilos.aba, { backgroundColor: selos[a.cor].fundo }, marcada && estilos.abaAtiva]}
            accessibilityRole="tab"
            accessibilityState={{ selected: marcada }}
          >
            <Text style={[estilos.textoAba, { color: selos[a.cor].texto }, marcada && estilos.textoAbaAtiva]}>{a.rotulo}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Escolha única em chips que rolam para o lado (ex.: período, cidade, dia). null serve para a
 * opção "todos". A marcada fica em vinho; o leitor de tela ouve "selecionado".
 */
export function ChipsEscolha<T extends string | null>({ rotulo, opcoes, valor, aoMudar }: { rotulo?: string; opcoes: readonly { valor: T; rotulo: string }[]; valor: T; aoMudar: (valor: T) => void }) {
  return (
    <View style={estilos.blocoChips}>
      {rotulo ? <Text style={estilos.rotuloChips}>{rotulo}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas}>
        {opcoes.map((o) => {
          const marcado = o.valor === valor;
          return (
            <Pressable
              key={o.valor ?? 'todos'}
              onPress={() => aoMudar(o.valor)}
              hitSlop={4}
              style={[estilos.chip, marcado && estilos.chipMarcado]}
              accessibilityRole="radio"
              accessibilityState={{ checked: marcado }}
            >
              <Text style={[estilos.textoChip, marcado && estilos.textoChipMarcado]}>{o.rotulo}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Lista paginada (FlatList) com contagem, cabeçalho opcional, estado vazio e "carregar mais". */
export function ListaPaginada<T extends { id: number }>({
  lista,
  renderItem,
  contagem,
  cabecalho,
  vazio,
}: {
  lista: EstadoLista<T>;
  renderItem: (item: T, index: number) => ReactElement;
  /** Ex.: (n) => `${n} doadoras` */
  contagem: (total: number) => string;
  /** Ex.: o cabeçalho da tabela no PC. */
  cabecalho?: ReactNode;
  vazio: string;
}) {
  const posicao = useEstiloConteudo(true);

  if (lista.carregando && lista.itens.length === 0) return <ActivityIndicator style={estilos.centro} size="large" color={cores.rosaForte} />;
  if (lista.erro && lista.itens.length === 0) return <ErroAoCarregar mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />;

  return (
    <FlatList
      data={lista.itens}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={[estilos.lista, posicao]}
      refreshControl={<RefreshControl refreshing={lista.atualizando} onRefresh={lista.atualizar} colors={[cores.rosaForte]} />}
      onEndReachedThreshold={0.3}
      onEndReached={lista.carregarMais}
      ListHeaderComponent={
        lista.total > 0 ? (
          <>
            <Text style={estilos.contagem}>{contagem(lista.total)}</Text>
            {cabecalho}
          </>
        ) : null
      }
      ListEmptyComponent={<Text style={estilos.vazio}>{vazio}</Text>}
      ListFooterComponent={
        lista.carregandoMais ? (
          <ActivityIndicator color={cores.rosaForte} style={{ margin: 16 }} />
        ) : lista.erro ? (
          <Botao titulo="Tentar carregar mais" variante="secundario" aoPressionar={lista.carregarMais} />
        ) : null
      }
      renderItem={({ item, index }) => renderItem(item, index)}
    />
  );
}

const estilos = StyleSheet.create({
  topo: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  busca: { height: 48, backgroundColor: cores.campo, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.bordaCampo, paddingHorizontal: 14, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  abas: { gap: 8, paddingBottom: 4 },
  aba: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: 'transparent' },
  abaAtiva: { borderColor: cores.tinta },
  textoAba: { fontFamily: fontes.medio, fontSize: 14 },
  textoAbaAtiva: { fontFamily: fontes.negrito },
  blocoChips: { gap: 6 },
  rotuloChips: { ...rotuloMaiusculo },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.cartao },
  chipMarcado: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  textoChip: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta },
  textoChipMarcado: { color: cores.branco, fontFamily: fontes.semiNegrito },
  centro: { flex: 1 },
  lista: { padding: 16, paddingTop: 4, flexGrow: 1 },
  contagem: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 8 },
  vazio: { textAlign: 'center', color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 14, marginTop: 40 },
});
