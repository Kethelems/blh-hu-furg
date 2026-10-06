import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { AcaoCartao, CabecalhoTabelaColetas, CartaoColeta, LinhaColeta, quandoColeta } from '../componentes/Coletas';
import { useEstiloConteudo, useModoPC } from '../componentes/LayoutWeb';
import { ErroAoCarregar } from '../componentes/Tela';
import { dataCurta, proximosDias } from '../formularios/conversores';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { FiltrosColetas, listarColetas } from '../services/coletas';
import { cores, raio, selos } from '../theme';
import { Coleta } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Abas da agenda da equipe: cada uma é um filtro da API (UC10, UC11, UC17). */
const ABAS = [
  { chave: 'agendar', rotulo: 'A agendar', cor: 'ambar', filtro: { statusColeta: 'solicitada' }, vazio: 'Nenhum pedido aguardando agendamento.' },
  { chave: 'agendadas', rotulo: 'Agendadas', cor: 'azul', filtro: { statusColeta: 'agendada' }, vazio: 'Nenhuma coleta agendada.' },
  { chave: 'laboratorio', rotulo: 'Laboratório', cor: 'ambar', filtro: { statusColeta: 'realizada', tipo: 'coleta_leite', resultadoLaboratorio: 'aguardando' }, vazio: 'Nenhum frasco aguardando o resultado do laboratório.' },
  { chave: 'realizadas', rotulo: 'Realizadas', cor: 'verde', filtro: { statusColeta: 'realizada' }, vazio: 'Nenhuma coleta realizada ainda.' },
  { chave: 'canceladas', rotulo: 'Canceladas', cor: 'cinza', filtro: { statusColeta: 'cancelada' }, vazio: 'Nenhuma coleta cancelada.' },
  { chave: 'todas', rotulo: 'Todas', cor: 'neutro', filtro: {}, vazio: 'Nenhuma coleta.' },
] as const;

const POR_PAGINA = 30;
// Dias de rota domiciliar (segunda, quarta e sexta), para o filtro rápido por dia.
const DIAS_DE_ROTA = [1, 3, 5];

export function ColetasScreen({ navigation, route }: PropsTela<'Coletas'>) {
  const doadoraId = route.params?.doadoraId;
  // PC da equipe: agenda mais larga e em TABELA (data, doadora, local, tipo, situação, ações).
  const posicao = useEstiloConteudo(true);
  const tabela = useModoPC();
  // Vindo do cadastro de uma doadora, começa em "Todas": a equipe quer ver o histórico dela.
  // Vindo de um atalho do painel, começa na aba pedida.
  const abaInicial = ABAS.find((a) => a.chave === route.params?.aba) ?? (doadoraId ? ABAS[5] : ABAS[0]);
  const [aba, setAba] = useState<(typeof ABAS)[number]>(abaInicial);
  const [bairro, setBairro] = useState('');
  const [bairroAplicado, setBairroAplicado] = useState('');
  const [dia, setDia] = useState<string | null>(null);
  const [itens, setItens] = useState<Coleta[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const consultaAtual = useRef(0);

  // Espera a pessoa parar de digitar (0,4 s) antes de buscar: evita uma chamada à API por letra.
  useEffect(() => {
    const espera = setTimeout(() => setBairroAplicado(bairro.trim()), 400);
    return () => clearTimeout(espera);
  }, [bairro]);

  // O filtro por dia só faz sentido nas agendadas (as outras abas têm coletas sem data).
  const filtraDia = aba.chave === 'agendadas' && dia !== null;

  const carregar = useCallback(
    async (paginaDesejada: number, modo: 'inicio' | 'mais' | 'atualizar') => {
      const numero = ++consultaAtual.current; // resposta de uma consulta antiga é ignorada
      if (modo === 'inicio') setCarregando(true);
      if (modo === 'mais') setCarregandoMais(true);
      if (modo === 'atualizar') setAtualizando(true);
      setErro(null);
      try {
        const filtros: FiltrosColetas = {
          ...aba.filtro,
          bairro: bairroAplicado || undefined,
          dataInicio: filtraDia ? dia! : undefined,
          dataFim: filtraDia ? dia! : undefined,
          doadoraId,
          page: paginaDesejada,
          pageSize: POR_PAGINA,
        };
        const { itens: novos, meta } = await listarColetas(filtros);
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
    [aba, bairroAplicado, dia, filtraDia, doadoraId],
  );

  // Recarrega ao trocar filtros e ao voltar do detalhe (onde a coleta pode ter mudado).
  useFocusEffect(
    useCallback(() => {
      void carregar(1, 'inicio');
    }, [carregar]),
  );

  const temMais = itens.length < total;
  const agruparPorDia = aba.chave === 'agendadas';

  return (
    <View style={estilos.tela}>
      <View style={[estilos.topo, posicao]}>
        <TextInput
          style={estilos.busca}
          value={bairro}
          onChangeText={setBairro}
          placeholder="Filtrar por bairro..."
          placeholderTextColor={cores.tintaSuave}
          accessibilityLabel="Filtrar por bairro"
          returnKeyType="search"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas}>
          {ABAS.map((a) => (
            <Pressable
              key={a.chave}
              onPress={() => setAba(a)}
              hitSlop={4}
              style={[estilos.aba, { backgroundColor: selos[a.cor].fundo }, a.chave === aba.chave && estilos.abaAtiva]}
              accessibilityRole="tab"
              accessibilityState={{ selected: a.chave === aba.chave }}
            >
              <Text style={[estilos.textoAba, { color: selos[a.cor].texto }, a.chave === aba.chave && estilos.textoAbaAtiva]}>{a.rotulo}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {aba.chave === 'agendadas' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.abas}>
            {[null, ...proximosDias(6, DIAS_DE_ROTA)].map((d) => (
              <Pressable
                key={d ?? 'todos'}
                onPress={() => setDia(d)}
                hitSlop={4}
                style={[estilos.chipDia, d === dia && estilos.chipDiaAtivo]}
                accessibilityRole="tab"
                accessibilityState={{ selected: d === dia }}
              >
                <Text style={[estilos.textoDia, d === dia && estilos.textoDiaAtivo]}>{d ? dataCurta(d) : 'Todos os dias'}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {carregando && itens.length === 0 ? (
        <ActivityIndicator style={estilos.centro} size="large" color={cores.rosaForte} />
      ) : erro && itens.length === 0 ? (
        <ErroAoCarregar mensagem={erro} aoTentarDeNovo={() => carregar(1, 'inicio')} />
      ) : (
        <FlatList
          data={itens}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={[estilos.lista, posicao]}
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar(1, 'atualizar')} colors={[cores.rosaForte]} />}
          onEndReachedThreshold={0.3}
          onEndReached={() => temMais && !carregandoMais && !carregando && void carregar(pagina + 1, 'mais')}
          ListHeaderComponent={
            total > 0 ? (
              <>
                <Text style={estilos.contagem}>{total} {total === 1 ? 'coleta' : 'coletas'}</Text>
                {tabela && <CabecalhoTabelaColetas />}
              </>
            ) : null
          }
          ListEmptyComponent={<Text style={estilos.vazio}>{bairroAplicado ? `Nenhuma coleta no bairro "${bairroAplicado}".` : aba.vazio}</Text>}
          ListFooterComponent={
            carregandoMais ? <ActivityIndicator color={cores.rosaForte} style={{ margin: 16 }} /> : erro ? <Botao titulo="Tentar carregar mais" variante="secundario" aoPressionar={() => carregar(pagina + 1, 'mais')} /> : null
          }
          renderItem={({ item, index }) => {
            // Agendadas: um título a cada dia novo (a lista já vem ordenada por dia, período e bairro).
            const diaNovo = agruparPorDia && item.dataAgendada !== itens[index - 1]?.dataAgendada;
            // Ação principal direto no cartão, como no protótipo (sem precisar abrir o detalhe antes).
            const acoes =
              item.statusColeta === 'solicitada' ? (
                <AcaoCartao titulo="Agendar" principal aoPressionar={() => navigation.navigate('AgendarColeta', { coletaId: item.id })} />
              ) : item.statusColeta === 'agendada' ? (
                <>
                  <AcaoCartao titulo="Registrar" principal aoPressionar={() => navigation.navigate('RegistrarColeta', { coletaId: item.id })} />
                  <AcaoCartao titulo="Remarcar" aoPressionar={() => navigation.navigate('AgendarColeta', { coletaId: item.id })} />
                </>
              ) : item.registro?.resultadoLaboratorio === 'aguardando' ? (
                <AcaoCartao titulo={tabela ? 'Resultado' : 'Resultado do laboratório'} principal aoPressionar={() => navigation.navigate('ColetaDetalhe', { coletaId: item.id })} />
              ) : undefined;
            return (
              <View>
                {diaNovo && <Text style={estilos.tituloDia}>{quandoColeta({ dataAgendada: item.dataAgendada, periodo: null })}</Text>}
                {tabela ? (
                  <LinhaColeta coleta={item} aoPressionar={() => navigation.navigate('ColetaDetalhe', { coletaId: item.id })} acoes={acoes} />
                ) : (
                  <CartaoColeta coleta={item} paraEquipe aoPressionar={() => navigation.navigate('ColetaDetalhe', { coletaId: item.id })} acoes={acoes} />
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  topo: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  busca: { height: 48, backgroundColor: cores.campo, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.bordaCampo, paddingHorizontal: 14, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  abas: { gap: 8, paddingBottom: 4 },
  aba: { paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: 'transparent' },
  abaAtiva: { borderColor: cores.tinta },
  textoAba: { fontFamily: fontes.medio, fontSize: 14 },
  textoAbaAtiva: { fontFamily: fontes.negrito },
  chipDia: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.cartao },
  chipDiaAtivo: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  textoDia: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta },
  textoDiaAtivo: { color: cores.branco, fontFamily: fontes.semiNegrito },
  centro: { flex: 1 },
  lista: { padding: 16, paddingTop: 4, flexGrow: 1 },
  contagem: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 8 },
  tituloDia: { ...rotuloMaiusculo, marginTop: 10, marginBottom: 6 },
  vazio: { textAlign: 'center', color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 14, marginTop: 40 },
});
