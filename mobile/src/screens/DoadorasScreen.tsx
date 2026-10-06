import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Botao } from '../componentes/Botao';
import { ItemLista } from '../componentes/ItemLista';
import { SeloSituacao } from '../componentes/Selo';
import { useEstiloConteudo } from '../componentes/LayoutWeb';
import { ErroAoCarregar } from '../componentes/Tela';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { FiltrosDoadoras, listarDoadoras } from '../services/doadoras';
import { cores, raio, selos } from '../theme';
import { DoadoraResumo } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Abas da tela "Doadoras" (protótipo). Cada aba combina os DOIS status, sem misturá-los:
 * "Em análise" = cadastro ativo + aptidão pendente; "Aguardando kit" = apta sem entrega de kit registrada; "Inativas" = cadastro arquivado (qualquer aptidão).
 */
const ABAS = [
  { chave: 'analise', rotulo: 'Em análise', cor: 'ambar', filtro: { statusCadastro: 'ativo', statusAptidao: 'pendente' }, vazio: 'Nenhuma doadora aguardando análise.' },
  // Aptas que ainda não receberam o kit (o backend deriva isso das coletas).
  { chave: 'kit', rotulo: 'Aguardando kit', cor: 'ambar', filtro: { aguardandoKit: true }, vazio: 'Nenhuma doadora aguardando a entrega do kit.' },
  { chave: 'aptas', rotulo: 'Aptas', cor: 'verde', filtro: { statusCadastro: 'ativo', statusAptidao: 'apta' }, vazio: 'Nenhuma doadora apta no momento.' },
  { chave: 'naoAptas', rotulo: 'Não aptas', cor: 'vermelho', filtro: { statusCadastro: 'ativo', statusAptidao: 'nao_apta' }, vazio: 'Nenhuma doadora não apta.' },
  { chave: 'inativas', rotulo: 'Inativas', cor: 'cinza', filtro: { statusCadastro: 'arquivado' }, vazio: 'Nenhum cadastro inativo.' },
  { chave: 'todas', rotulo: 'Todas', cor: 'neutro', filtro: {}, vazio: 'Nenhuma doadora cadastrada ainda.' },
] as const;

const POR_PAGINA = 20;

export function DoadorasScreen({ navigation, route }: PropsTela<'Doadoras'>) {
  const { width: largura } = useWindowDimensions();
  // PC da equipe: lista mais larga, alinhada à esquerda, ao lado da barra lateral.
  const posicao = useEstiloConteudo(true);
  // Vindo de um atalho do painel, começa na aba pedida.
  const [aba, setAba] = useState<(typeof ABAS)[number]>(ABAS.find((a) => a.chave === route.params?.aba) ?? ABAS[0]);
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [itens, setItens] = useState<DoadoraResumo[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const consultaAtual = useRef(0);

  // Espera a pessoa parar de digitar (0,4 s) antes de buscar: evita uma chamada à API por letra.
  useEffect(() => {
    const espera = setTimeout(() => setBuscaAplicada(busca.trim()), 400);
    return () => clearTimeout(espera);
  }, [busca]);

  const carregar = useCallback(
    async (paginaDesejada: number, modo: 'inicio' | 'mais' | 'atualizar') => {
      // Se a pessoa trocar de aba no meio de uma consulta, a resposta antiga é ignorada.
      const numero = ++consultaAtual.current;
      if (modo === 'inicio') setCarregando(true);
      if (modo === 'mais') setCarregandoMais(true);
      if (modo === 'atualizar') setAtualizando(true);
      setErro(null);
      try {
        const filtros: FiltrosDoadoras = { ...aba.filtro, busca: buscaAplicada || undefined, page: paginaDesejada, pageSize: POR_PAGINA };
        const { itens: novos, meta } = await listarDoadoras(filtros);
        if (numero !== consultaAtual.current) return;
        setItens((atuais) => (paginaDesejada === 1 ? novos : [...atuais, ...novos]));
        setTotal(meta.total);
        setPagina(paginaDesejada);
      } catch (e) {
        if (numero === consultaAtual.current) setErro(mensagemDeErro(e));
      } finally {
        if (numero === consultaAtual.current) {
          setCarregando(false);
          setCarregandoMais(false);
          setAtualizando(false);
        }
      }
    },
    [aba, buscaAplicada],
  );

  // Recarrega ao trocar aba/busca e ao voltar do detalhe (onde algo pode ter mudado).
  useFocusEffect(
    useCallback(() => {
      void carregar(1, 'inicio');
    }, [carregar]),
  );

  const temMais = itens.length < total;
  // Tela larga (PC da equipe, RNF01): a lista vira tabela, que aproveita o espaço do monitor.
  const tabela = largura >= 760;

  return (
    <View style={estilos.tela}>
      <View style={[estilos.topo, posicao]}>
        <TextInput
          style={estilos.busca}
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar por nome, bairro ou CPF..."
          placeholderTextColor={cores.tintaSuave}
          accessibilityLabel="Buscar doadora"
          returnKeyType="search"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas}>
          {ABAS.map((a) => (
            <Pressable
              key={a.chave}
              onPress={() => setAba(a)}
              hitSlop={4} // 40 px + 8 px de toque = 48 px
              // Cor do status (protótipo) + o filtro ativo BEM marcado (borda escura e negrito),
              // que no protótipo não dava para distinguir.
              style={[estilos.aba, { backgroundColor: selos[a.cor].fundo }, a.chave === aba.chave && estilos.abaAtiva]}
              accessibilityRole="tab"
              accessibilityState={{ selected: a.chave === aba.chave }}
            >
              <Text style={[estilos.textoAba, { color: selos[a.cor].texto }, a.chave === aba.chave && estilos.textoAbaAtiva]}>{a.rotulo}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {carregando && itens.length === 0 ? (
        <ActivityIndicator style={estilos.centro} size="large" color={cores.rosaForte} />
      ) : erro && itens.length === 0 ? (
        <ErroAoCarregar mensagem={erro} aoTentarDeNovo={() => carregar(1, 'inicio')} />
      ) : (
        <FlatList
          data={itens}
          keyExtractor={(d) => String(d.id)}
          contentContainerStyle={[estilos.lista, posicao]}
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar(1, 'atualizar')} colors={[cores.rosaForte]} />}
          onEndReachedThreshold={0.3}
          onEndReached={() => temMais && !carregandoMais && !carregando && void carregar(pagina + 1, 'mais')}
          ListHeaderComponent={
            total > 0 ? (
              <>
                <Text style={estilos.contagem}>{total} {total === 1 ? 'doadora' : 'doadoras'}</Text>
                {tabela && <CabecalhoTabela />}
              </>
            ) : null
          }
          ListEmptyComponent={<Text style={estilos.vazio}>{buscaAplicada ? `Nenhuma doadora encontrada para "${buscaAplicada}".` : aba.vazio}</Text>}
          ListFooterComponent={
            carregandoMais ? <ActivityIndicator color={cores.rosaForte} style={{ margin: 16 }} /> : erro ? <Botao titulo="Tentar carregar mais" variante="secundario" aoPressionar={() => carregar(pagina + 1, 'mais')} /> : null
          }
          renderItem={({ item }) => {
            const abrir = () => navigation.navigate('DoadoraDetalhe', { doadoraId: item.id });
            return tabela ? <LinhaTabela doadora={item} aoPressionar={abrir} /> : <ItemDoadora doadora={item} aoPressionar={abrir} />;
          }}
        />
      )}
    </View>
  );
}

function ItemDoadora({ doadora, aoPressionar }: { doadora: DoadoraResumo; aoPressionar: () => void }) {
  const local = [doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || 'Endereço não informado';
  const distancia = doadora.distanciaKmBlh !== null ? ` · ${String(doadora.distanciaKmBlh).replace('.', ',')} km` : '';
  return (
    <ItemLista
      icone="person-outline"
      titulo={doadora.nome}
      descricao={`${local}${distancia}\n${doadora.matricula ? `Matrícula ${doadora.matricula}` : 'Sem matrícula'}`}
      direita={<SeloSituacao statusCadastro={doadora.statusCadastro} statusAptidao={doadora.statusAptidao} kitEntregue={doadora.kitEntregue} />}
      aoPressionar={aoPressionar}
    />
  );
}
// --- Tabela (tela larga) -------------------------------------------------------

const COLUNAS = [
  { titulo: 'Nome', flex: 3 },
  { titulo: 'Bairro · cidade', flex: 3 },
  { titulo: 'Distância', flex: 1.2 },
  { titulo: 'Matrícula', flex: 1.2 },
  { titulo: 'Situação', flex: 1.8 },
] as const;

function CabecalhoTabela() {
  return (
    <View style={[estilos.linhaTabela, estilos.cabecalhoTabela]} accessibilityRole="header">
      {COLUNAS.map((c) => (
        <Text key={c.titulo} style={[estilos.tituloColuna, { flex: c.flex }]}>
          {c.titulo}
        </Text>
      ))}
    </View>
  );
}

function LinhaTabela({ doadora, aoPressionar }: { doadora: DoadoraResumo; aoPressionar: () => void }) {
  const local = [doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || '—';
  return (
    <Pressable
      onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.linhaTabela, (pressed || hovered) && estilos.linhaDestacada]}
      accessibilityRole="button"
      accessibilityLabel={`Abrir cadastro de ${doadora.nome}`}
    >
      <Text style={[estilos.celula, estilos.celulaNome, { flex: COLUNAS[0].flex }]} numberOfLines={1}>{doadora.nome}</Text>
      <Text style={[estilos.celula, { flex: COLUNAS[1].flex }]} numberOfLines={1}>{local}</Text>
      <Text style={[estilos.celula, { flex: COLUNAS[2].flex }]}>{doadora.distanciaKmBlh !== null ? `${String(doadora.distanciaKmBlh).replace('.', ',')} km` : '—'}</Text>
      <Text style={[estilos.celula, { flex: COLUNAS[3].flex }]}>{doadora.matricula ?? '—'}</Text>
      <View style={{ flex: COLUNAS[4].flex }}>
        <SeloSituacao statusCadastro={doadora.statusCadastro} statusAptidao={doadora.statusAptidao} kitEntregue={doadora.kitEntregue} />
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  topo: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  linhaTabela: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: cores.borda, minHeight: 52 },
  cabecalhoTabela: { borderBottomColor: cores.bordaCampo, minHeight: 40, paddingVertical: 8 },
  tituloColuna: { ...rotuloMaiusculo },
  linhaDestacada: { backgroundColor: cores.cremeEscuro },
  celula: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta },
  celulaNome: { fontFamily: fontes.semiNegrito },
  busca: { height: 48, backgroundColor: cores.campo, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.bordaCampo, paddingHorizontal: 14, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  abas: { gap: 8, paddingBottom: 8 },
  aba: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: 'transparent' },
  abaAtiva: { borderColor: cores.tinta },
  textoAba: { fontFamily: fontes.medio, fontSize: 14 },
  textoAbaAtiva: { fontFamily: fontes.negrito },
  centro: { flex: 1 },
  lista: { padding: 16, paddingTop: 4, flexGrow: 1 },
  contagem: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 8 },
  vazio: { textAlign: 'center', color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 14, marginTop: 40 },
});
