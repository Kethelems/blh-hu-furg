import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { ErroAoCarregar } from '../componentes/Tela';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { FiltrosDoadoras, listarDoadoras } from '../services/doadoras';
import { cores, raio } from '../theme';
import { DoadoraResumo, TEXTO_APTIDAO } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Abas da tela "Doadoras" (protótipo). Cada aba combina os DOIS status, sem misturá-los:
 * "Em análise" = cadastro ativo + aptidão pendente; "Inativas" = cadastro arquivado (qualquer aptidão).
 */
const ABAS = [
  { chave: 'analise', rotulo: 'Em análise', filtro: { statusCadastro: 'ativo', statusAptidao: 'pendente' }, vazio: 'Nenhuma doadora aguardando análise.' },
  { chave: 'aptas', rotulo: 'Aptas', filtro: { statusCadastro: 'ativo', statusAptidao: 'apta' }, vazio: 'Nenhuma doadora apta no momento.' },
  { chave: 'naoAptas', rotulo: 'Não aptas', filtro: { statusCadastro: 'ativo', statusAptidao: 'nao_apta' }, vazio: 'Nenhuma doadora não apta.' },
  { chave: 'inativas', rotulo: 'Inativas', filtro: { statusCadastro: 'arquivado' }, vazio: 'Nenhum cadastro inativo.' },
  { chave: 'todas', rotulo: 'Todas', filtro: {}, vazio: 'Nenhuma doadora cadastrada ainda.' },
] as const;

const POR_PAGINA = 20;

export function DoadorasScreen({ navigation }: PropsTela<'Doadoras'>) {
  const [aba, setAba] = useState<(typeof ABAS)[number]>(ABAS[0]);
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

  return (
    <View style={estilos.tela}>
      <View style={estilos.topo}>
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
              style={[estilos.aba, a.chave === aba.chave && estilos.abaAtiva]}
              accessibilityRole="tab"
              accessibilityState={{ selected: a.chave === aba.chave }}
            >
              <Text style={[estilos.textoAba, a.chave === aba.chave && estilos.textoAbaAtiva]}>{a.rotulo}</Text>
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
          contentContainerStyle={estilos.lista}
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar(1, 'atualizar')} colors={[cores.rosaForte]} />}
          onEndReachedThreshold={0.3}
          onEndReached={() => temMais && !carregandoMais && !carregando && void carregar(pagina + 1, 'mais')}
          ListHeaderComponent={total > 0 ? <Text style={estilos.contagem}>{total} {total === 1 ? 'doadora' : 'doadoras'}</Text> : null}
          ListEmptyComponent={<Text style={estilos.vazio}>{buscaAplicada ? `Nenhuma doadora encontrada para "${buscaAplicada}".` : aba.vazio}</Text>}
          ListFooterComponent={
            carregandoMais ? <ActivityIndicator color={cores.rosaForte} style={{ margin: 16 }} /> : erro ? <Botao titulo="Tentar carregar mais" variante="secundario" aoPressionar={() => carregar(pagina + 1, 'mais')} /> : null
          }
          renderItem={({ item }) => <ItemDoadora doadora={item} aoPressionar={() => navigation.navigate('DoadoraDetalhe', { doadoraId: item.id })} />}
        />
      )}
    </View>
  );
}

function ItemDoadora({ doadora, aoPressionar }: { doadora: DoadoraResumo; aoPressionar: () => void }) {
  const local = [doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || 'Endereço não informado';
  const inativa = doadora.statusCadastro === 'arquivado';
  return (
    <Pressable onPress={aoPressionar} style={({ pressed }) => [estilos.item, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Abrir cadastro de ${doadora.nome}`}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.nome}>{doadora.nome}</Text>
        <Text style={estilos.detalhe}>{local}{doadora.distanciaKmBlh !== null ? ` · ${String(doadora.distanciaKmBlh).replace('.', ',')} km` : ''}</Text>
        <Text style={estilos.detalhe}>{doadora.matricula ? `Matrícula ${doadora.matricula}` : 'Sem matrícula'}</Text>
      </View>
      <View style={[estilos.selo, inativa ? estilos.seloInativo : estilos[`selo_${doadora.statusAptidao}`]]}>
        <Text style={estilos.textoSelo}>{inativa ? 'Inativa' : TEXTO_APTIDAO[doadora.statusAptidao]}</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  topo: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  busca: { height: 46, backgroundColor: cores.branco, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, paddingHorizontal: 14, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  abas: { gap: 8, paddingBottom: 8 },
  aba: { paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.branco },
  abaAtiva: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  textoAba: { color: cores.tinta, fontFamily: fontes.texto, fontSize: 14 },
  textoAbaAtiva: { color: cores.branco, fontFamily: fontes.semiNegrito },
  centro: { flex: 1 },
  lista: { padding: 16, paddingTop: 4, flexGrow: 1 },
  contagem: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 8 },
  vazio: { textAlign: 'center', color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 14, marginTop: 40 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: cores.branco, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, padding: 14, marginBottom: 10, gap: 10 },
  nome: { fontSize: 15, fontFamily: fontes.semiNegrito, color: cores.tinta },
  detalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  selo: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  selo_apta: { backgroundColor: '#dcefe1' },
  selo_pendente: { backgroundColor: '#ece7f5' },
  selo_nao_apta: { backgroundColor: cores.erroFundo },
  seloInativo: { backgroundColor: cores.cremeEscuro },
  textoSelo: { fontSize: 12, fontFamily: fontes.semiNegrito, color: cores.tinta },
});
