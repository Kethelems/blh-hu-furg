import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { BarraMeta, CartaoNumero, GraficoPorDia } from '../componentes/Indicadores';
import { useModoPC } from '../componentes/LayoutWeb';
import { CampoBusca } from '../componentes/Lista';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { dataBrParaIso, hojeIso, isoParaDataBr, litros, mascaraData, nomeDoMes, numeroBrParaNumero, numeroParaTextoBr, somarDias } from '../formularios/conversores';
import { mensagemDeErro, useCarregar, useComEspera } from '../hooks';
import { imprimirOuCompartilhar } from '../pdf';
import { FiltrosDoRelatorio, htmlDoRelatorio } from '../relatorioPdf';
import { buscarIndicadores, buscarResumo, definirMeta } from '../services/indicadores';
import { cores, raio } from '../theme';
import { CIDADES } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Períodos rápidos, como no protótipo. "personalizado" usa as datas digitadas. */
const PERIODOS = [
  { chave: '15', rotulo: '15 dias' },
  { chave: '30', rotulo: '30 dias' },
  { chave: 'mes', rotulo: 'Este mês' },
  { chave: 'personalizado', rotulo: 'Personalizado' },
] as const;
type ChavePeriodo = (typeof PERIODOS)[number]['chave'];

const MAXIMO_LITROS_META = 9999.99; // mesmo limite da API (decimal 6,2)

/** Datas do período rápido (hoje incluído). */
function datasDoPeriodo(chave: Exclude<ChavePeriodo, 'personalizado'>): { dataInicio: string; dataFim: string } {
  const hoje = hojeIso();
  if (chave === 'mes') return { dataInicio: `${hoje.slice(0, 7)}-01`, dataFim: hoje };
  return { dataInicio: somarDias(hoje, -(Number(chave) - 1)), dataFim: hoje };
}

/** Relatórios e indicadores da equipe (UC14) e meta de captação do mês (UC19). */
export function RelatoriosScreen() {
  const modoPC = useModoPC();
  const [periodo, setPeriodo] = useState<ChavePeriodo>('15');
  const [inicioDigitado, setInicioDigitado] = useState('');
  const [fimDigitado, setFimDigitado] = useState('');
  const [cidade, setCidade] = useState<string | null>(null);
  const [bairro, setBairro] = useState('');
  const bairroAplicado = useComEspera(bairro);

  // Período personalizado: só consulta com as duas datas válidas e na ordem certa.
  const inicioIso = dataBrParaIso(inicioDigitado);
  const fimIso = dataBrParaIso(fimDigitado);
  const erroPeriodo =
    periodo !== 'personalizado' ? null : !inicioIso || !fimIso ? 'Digite as duas datas (dd/mm/aaaa).' : inicioIso > fimIso ? 'A data inicial precisa ser igual ou anterior à final.' : null;
  const datas = periodo === 'personalizado' ? (erroPeriodo ? null : { dataInicio: inicioIso!, dataFim: fimIso! }) : datasDoPeriodo(periodo);

  const relatorio = useCarregar(() => (datas ? buscarIndicadores({ ...datas, cidade: cidade ?? undefined, bairro: bairroAplicado || undefined }) : Promise.resolve(null)));
  const resumo = useCarregar(() => buscarResumo());

  // Filtros mudaram: busca de novo. Na abertura não, porque o useCarregar já busca.
  const chaveFiltros = `${datas?.dataInicio}|${datas?.dataFim}|${cidade}|${bairroAplicado}`;
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    void relatorio.recarregar();
  }, [chaveFiltros]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tela larga={modoPC}>
      {/* Filtros */}
      <View style={estilos.filtros}>
        <Chips rotulo="Período" opcoes={PERIODOS.map((p) => ({ valor: p.chave, rotulo: p.rotulo }))} valor={periodo} aoMudar={(v) => setPeriodo(v as ChavePeriodo)} />
        {periodo === 'personalizado' && (
          <View style={estilos.datas}>
            <View style={estilos.flex}>
              <Campo rotulo="De" value={inicioDigitado} onChangeText={(t) => setInicioDigitado(mascaraData(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} />
            </View>
            <View style={estilos.flex}>
              <Campo rotulo="Até" value={fimDigitado} onChangeText={(t) => setFimDigitado(mascaraData(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} />
            </View>
          </View>
        )}
        <Chips rotulo="Cidade" opcoes={[{ valor: '', rotulo: 'Todas' }, ...CIDADES.map((c) => ({ valor: c, rotulo: c.replace('/RS', '') }))]} valor={cidade ?? ''} aoMudar={(v) => setCidade(v || null)} />
        <CampoBusca valor={bairro} aoMudar={setBairro} placeholder="Filtrar por bairro..." rotulo="Filtrar por bairro" />
      </View>

      <MetaDoMes resumo={resumo} />

      {erroPeriodo && periodo === 'personalizado' && (inicioDigitado.length === 10 || fimDigitado.length === 10) ? (
        <Mensagem tipo="aviso" texto={erroPeriodo} />
      ) : relatorio.erro && !relatorio.dados ? (
        <ErroAoCarregar mensagem={relatorio.erro} aoTentarDeNovo={relatorio.recarregar} />
      ) : !relatorio.dados ? (
        relatorio.carregando ? <Carregando /> : null
      ) : (
        <Relatorio dados={relatorio.dados} resumo={resumo.dados} filtros={{ cidade, bairro: bairroAplicado || null }} atualizando={relatorio.carregando} />
      )}
    </Tela>
  );
}

type Dados = NonNullable<Awaited<ReturnType<typeof buscarIndicadores>>>;

type Resumo = Awaited<ReturnType<typeof buscarResumo>>;

function Relatorio({ dados, resumo, filtros, atualizando }: { dados: Dados; resumo: Resumo | undefined; filtros: FiltrosDoRelatorio; atualizando: boolean }) {
  const doadorasAtivas = resumo?.doadorasAtivas;
  const [gerando, setGerando] = useState(false);
  const [erroPdf, setErroPdf] = useState<string | null>(null);

  /** PDF com os mesmos números da tela (no navegador, "Salvar como PDF" na impressão). */
  async function gerarPdf() {
    if (gerando) return;
    setErroPdf(null);
    setGerando(true);
    try {
      await imprimirOuCompartilhar(htmlDoRelatorio(dados, resumo, filtros), 'Relatório do BLH');
    } catch (e) {
      setErroPdf(mensagemDeErro(e));
    } finally {
      setGerando(false);
    }
  }

  const periodoTexto = dados.dataInicio === dados.dataFim ? isoParaDataBr(dados.dataInicio) : `${isoParaDataBr(dados.dataInicio)} a ${isoParaDataBr(dados.dataFim)}`;
  return (
    <View style={atualizando && estilos.atualizando}>
      <View style={estilos.linhaPeriodo}>
        <Text style={estilos.periodo}>{periodoTexto}</Text>
        <Pressable
          onPress={gerarPdf}
          disabled={gerando || atualizando}
          hitSlop={8}
          style={({ pressed }) => [estilos.botaoPdf, (pressed || gerando) && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="Gerar relatório em PDF"
          accessibilityState={{ disabled: gerando || atualizando, busy: gerando }}
        >
          {gerando ? <ActivityIndicator size="small" color={cores.rosaForte} /> : <Ionicons name="document-text-outline" size={18} color={cores.rosaForte} />}
          <Text style={estilos.link}>Gerar PDF</Text>
        </Pressable>
      </View>
      {erroPdf && <Mensagem texto={erroPdf} />}

      <View style={estilos.grade}>
        {doadorasAtivas !== undefined && <CartaoNumero icone="people-outline" valor={String(doadorasAtivas)} rotulo="Doadoras ativas" detalhe="Hoje, sem filtro de período" />}
        <CartaoNumero icone="water-outline" cor="azul" valor={litros(dados.volumeColetadoMl)} rotulo="Volume coletado" />
        <CartaoNumero icone="car-outline" valor={String(dados.atendimentos)} rotulo="Atendimentos" detalhe={`${dados.coletasLeite} ${dados.coletasLeite === 1 ? 'coleta' : 'coletas'} de leite · ${dados.entregasKit} ${dados.entregasKit === 1 ? 'kit' : 'kits'}`} />
        <CartaoNumero
          icone="trash-outline"
          cor={dados.descartadoTotalMl > 0 ? 'vermelho' : 'cinza'}
          valor={litros(dados.descartadoTotalMl)}
          rotulo="Descartado"
          detalhe={`${numeroParaTextoBr(dados.percentualDescartado)}% do coletado`}
        />
      </View>

      {dados.atendimentos === 0 ? (
        <Text style={estilos.vazio}>Nenhuma coleta realizada neste período. Os números aparecem assim que houver coletas registradas.</Text>
      ) : (
        <>
          <Quadro titulo="Descarte">
            <Linha rotulo="Na coleta (não conformidade)" valor={litros(dados.descartadoColetaMl)} />
            <Linha rotulo="No laboratório (análise de acidez)" valor={litros(dados.descartadoLaboratorioMl)} />
            <Linha rotulo="Total" valor={`${litros(dados.descartadoTotalMl)} · ${numeroParaTextoBr(dados.percentualDescartado)}%`} destaque />
          </Quadro>

          <Quadro titulo="Laboratório (frascos)">
            <Linha rotulo="Aproveitados" valor={String(dados.laboratorio.aproveitados)} />
            <Linha rotulo="Descartados" valor={String(dados.laboratorio.descartados)} />
            <Linha rotulo="Aguardando resultado" valor={String(dados.laboratorio.aguardando)} />
          </Quadro>

          {dados.porDia.length > 0 && (
            <Quadro titulo="Volume por dia (litros)">
              <GraficoPorDia dados={dados.porDia} />
            </Quadro>
          )}

          <Quadro titulo="Por bairro">
            {dados.porBairro.map((b) => (
              <Linha key={b.bairro ?? 'posto'} rotulo={b.bairro ?? 'Entrega em posto'} valor={`${litros(b.volumeMl)} · ${b.atendimentos} ${b.atendimentos === 1 ? 'visita' : 'visitas'}`} />
            ))}
          </Quadro>
        </>
      )}
    </View>
  );
}

/** Meta do mês atual com edição (UC19). Não depende dos filtros: a meta é do mês. */
function MetaDoMes({ resumo }: { resumo: ReturnType<typeof useCarregar<Awaited<ReturnType<typeof buscarResumo>>>> }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const dados = resumo.dados;

  if (!dados) return resumo.erro ? <Mensagem texto={`Meta do mês: ${resumo.erro}`} /> : null;
  const { litros: meta, percentualAtingido } = dados.meta;

  async function salvar() {
    if (salvando || !dados) return;
    const valor = numeroBrParaNumero(texto);
    if (valor === null || Number.isNaN(valor) || valor <= 0) return setErro('Informe a meta em litros, maior que zero (ex.: 100 ou 85,5).');
    if (valor > MAXIMO_LITROS_META) return setErro('A meta deve ser de no máximo 9.999,99 litros.');
    setErro(null);
    setSalvando(true);
    try {
      await definirMeta(dados.mes, Math.round(valor * 100) / 100);
      await resumo.recarregar();
      setEditando(false);
      setSalvo(true);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={estilos.meta}>
      <View style={estilos.linhaTitulo}>
        <Text style={estilos.tituloQuadro}>Meta de {nomeDoMes(dados.mes)}</Text>
        {!editando && (
          <Pressable
            onPress={() => {
              setTexto(meta === null ? '' : numeroParaTextoBr(meta));
              setSalvo(false);
              setEditando(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={estilos.link}>{meta === null ? 'Definir meta' : 'Alterar'}</Text>
          </Pressable>
        )}
      </View>

      {meta === null ? (
        <Text style={estilos.textoMeta}>Meta ainda não definida. Coletado no mês: {litros(dados.volumeColetadoMl)}.</Text>
      ) : (
        <>
          <Text style={estilos.textoMeta}>
            <Text style={estilos.numeroMeta}>{litros(dados.volumeColetadoMl)}</Text> de {numeroParaTextoBr(meta)} L · {numeroParaTextoBr(percentualAtingido ?? 0)}%
          </Text>
          <BarraMeta percentual={percentualAtingido ?? 0} />
        </>
      )}

      {editando && (
        <View style={estilos.edicao}>
          <Campo rotulo="Meta do mês, em litros" value={texto} onChangeText={setTexto} keyboardType="decimal-pad" placeholder="Ex.: 100" erro={erro ?? undefined} autoFocus />
          <View style={estilos.botoes}>
            <View style={estilos.flex}>
              <Botao titulo="Salvar meta" aoPressionar={salvar} carregando={salvando} />
            </View>
            <View style={estilos.flex}>
              <Botao titulo="Cancelar" variante="secundario" aoPressionar={() => setEditando(false)} desabilitado={salvando} />
            </View>
          </View>
        </View>
      )}
      {salvo && <Mensagem tipo="sucesso" texto="Meta salva. Ela já aparece para as doadoras." />}
    </View>
  );
}

function Chips({ rotulo, opcoes, valor, aoMudar }: { rotulo: string; opcoes: { valor: string; rotulo: string }[]; valor: string; aoMudar: (v: string) => void }) {
  return (
    <View style={estilos.blocoChips}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chips}>
        {opcoes.map((o) => {
          const marcado = o.valor === valor;
          return (
            <Pressable key={o.valor} onPress={() => aoMudar(o.valor)} hitSlop={4} style={[estilos.chip, marcado && estilos.chipMarcado]} accessibilityRole="radio" accessibilityState={{ checked: marcado }}>
              <Text style={[estilos.textoChip, marcado && estilos.textoChipMarcado]}>{o.rotulo}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Quadro({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={estilos.quadro}>
      <Text style={estilos.tituloQuadro}>{titulo}</Text>
      {children}
    </View>
  );
}

function Linha({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <View style={[estilos.linha, destaque && estilos.linhaDestaque]}>
      <Text style={[estilos.textoLinha, destaque && estilos.negrito]}>{rotulo}</Text>
      <Text style={[estilos.valorLinha, destaque && estilos.negrito]}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  filtros: { gap: 10, marginTop: 8, marginBottom: 16 },
  datas: { flexDirection: 'row', gap: 12 },
  blocoChips: { gap: 6 },
  rotulo: { ...rotuloMaiusculo },
  chips: { gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.cartao },
  chipMarcado: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  textoChip: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta },
  textoChipMarcado: { color: cores.branco, fontFamily: fontes.semiNegrito },
  meta: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 18, gap: 10, marginBottom: 16 },
  linhaTitulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  textoMeta: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave },
  numeroMeta: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta },
  edicao: { marginTop: 4 },
  botoes: { flexDirection: 'row', gap: 10 },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
  linhaPeriodo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 },
  periodo: { ...rotuloMaiusculo, flexShrink: 1 },
  botaoPdf: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 4 },
  atualizando: { opacity: 0.6 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center', marginVertical: 24, lineHeight: 20 },
  quadro: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 18, marginBottom: 16, gap: 4 },
  tituloQuadro: { fontFamily: fontes.titulo, fontSize: 19, color: cores.tinta, marginBottom: 6 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: cores.borda },
  linhaDestaque: { borderBottomWidth: 0 },
  textoLinha: { flex: 1, fontFamily: fontes.texto, fontSize: 14, color: cores.tinta },
  valorLinha: { fontFamily: fontes.medio, fontSize: 14, color: cores.tinta },
  negrito: { fontFamily: fontes.semiNegrito },
});
