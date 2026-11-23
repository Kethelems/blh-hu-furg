import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MESES, dataCurta, diaDaSemana, diaDaSemanaCurto, diaMes, primeiroDiaParaAgendar, proximosDias, somarDias, volumeMl } from '../formularios/conversores';
import { CorSelo, cores, raio, selos } from '../theme';
import { Coleta, NOME_PERIODO, NOME_STATUS_COLETA, NOME_TIPO_COLETA, Periodo, StatusColeta, TEXTO_ALERTA_DOADORA } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';
import { Selo } from './Selo';

const COR_STATUS: Record<StatusColeta, CorSelo> = { solicitada: 'ambar', agendada: 'azul', realizada: 'verde', cancelada: 'cinza' };

const EM_ABERTO: readonly StatusColeta[] = ['solicitada', 'agendada'];

/**
 * Situação das coletas da doadora, usada na Home e em Minhas coletas: kit recebido, coleta de
 * leite em aberto, coletas abertas (a mais próxima primeiro) e histórico.
 */
export function resumoColetasDoadora(coletas: Coleta[]) {
  const abertas = coletas
    .filter((c) => EM_ABERTO.includes(c.statusColeta))
    .sort((a, b) => (a.dataAgendada ?? '9999').localeCompare(b.dataAgendada ?? '9999')); // sem data por último
  return {
    kitRecebido: coletas.some((c) => c.tipo === 'entrega_kit' && c.statusColeta === 'realizada'),
    leiteEmAberto: abertas.some((c) => c.tipo === 'coleta_leite'),
    abertas,
    historico: coletas.filter((c) => !EM_ABERTO.includes(c.statusColeta)),
  };
}

/** Selo da situação da coleta. */
export function SeloColeta({ status }: { status: StatusColeta }) {
  return <Selo texto={NOME_STATUS_COLETA[status]} cor={COR_STATUS[status]} />;
}

/** Ex.: "Sex 17/10 · Manhã", ou "Sem data". */
export function quandoColeta(coleta: Pick<Coleta, 'dataAgendada' | 'periodo'>): string {
  if (!coleta.dataAgendada) return 'Sem data';
  return `${dataCurta(coleta.dataAgendada)}${coleta.periodo ? ` · ${NOME_PERIODO[coleta.periodo]}` : ''}`;
}

/**
 * Janela de horário do protótipo. O sistema agenda só por período (decisão do TCC); a janela
 * apenas explica o que o período significa em cada rota.
 */
export function janelaHorario(coleta: Pick<Coleta, 'localColeta' | 'postoSelecionado' | 'periodo'>): string | null {
  if (!coleta.periodo) return null;
  if (coleta.localColeta === 'posto') {
    return coleta.postoSelecionado === 'hidroviaria' ? 'Tarde · 14h30 às 14h55' : NOME_PERIODO[coleta.periodo];
  }
  return coleta.periodo === 'tarde' ? 'Tarde · 13h30 às 17h' : 'Manhã · saída às 9h';
}

const NOMES_DIAS_PLURAL = ['Domingos', 'Segundas', 'Terças', 'Quartas', 'Quintas', 'Sextas', 'Sábados'];

/** Textos do cartão de horário a partir da rota (horários do protótipo). */
export function horarioDaRota(rota: Coleta['rota']): { dias: string; horario: string } {
  const nomes = (rota.dias ?? []).map((d) => NOMES_DIAS_PLURAL[d]);
  const dias = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1].toLowerCase()}` : (nomes[0] ?? 'Qualquer dia');
  return { dias, horario: rota.periodo === 'manha' ? 'Saída às 9h' : 'Entre 13h30 e 17h' };
}

/** Cartão "Quando a equipe passa" (ou "Quando entregar"), com dia e horário em destaque. */
export function CartaoHorario({ titulo, dias, horario, detalhe, observacao }: { titulo: string; dias: string; horario: string | null; detalhe?: string | null; observacao?: string | null }) {
  return (
    <View style={estilos.horarioCartao} accessibilityRole="summary">
      <View style={estilos.horarioIcone}>
        <Ionicons name="time-outline" size={22} color={cores.tinta} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.horarioTitulo}>{titulo}</Text>
        <Text style={estilos.horarioDias}>{dias}</Text>
        {horario && <Text style={estilos.horarioHora}>{horario}</Text>}
        {detalhe && <Text style={estilos.horarioDetalhe}>{detalhe}</Text>}
        {observacao && <Text style={estilos.horarioObs}>{observacao}</Text>}
      </View>
    </View>
  );
}

/** Bairro (em casa) ou nome do posto. */
export const ondeColeta = (coleta: Coleta) => (coleta.localColeta === 'posto' ? `Posto: ${coleta.nomePosto}` : `Em casa · ${coleta.bairro ?? 'bairro não informado'}`);

/** Cartão de coleta do protótipo: data à esquerda, dados e situação. "acoes" são os botões da equipe. */
export function CartaoColeta({ coleta, paraEquipe, aoPressionar, acoes }: { coleta: Coleta; paraEquipe: boolean; aoPressionar: () => void; acoes?: ReactNode }) {
  const tipo = NOME_TIPO_COLETA[coleta.tipo];
  const janela = janelaHorario(coleta);
  const frascos = coleta.quantidadeFrascos ? `${coleta.quantidadeFrascos} ${coleta.quantidadeFrascos === 1 ? 'frasco' : 'frascos'}` : null;
  // Realizada: mostra a data em que aconteceu, que pode diferir da agendada.
  const realizadaEm = coleta.statusColeta === 'realizada' ? (coleta.registro?.dataRealizada ?? null) : null;
  const diaExibido = realizadaEm ?? coleta.dataAgendada;
  // A janela de horário só aparece enquanto a coleta não aconteceu.
  const volume = coleta.registro?.volumeMl != null ? ` · ${volumeMl(coleta.registro.volumeMl)}` : '';
  const quando =
    coleta.statusColeta === 'cancelada'
      ? 'Cancelada'
      : realizadaEm
        ? `${coleta.tipo === 'entrega_kit' ? 'Entregue' : 'Coletada'} em ${diaMes(realizadaEm)}${volume}`
        : (janela ?? 'A equipe vai agendar');

  return (
    <View style={[estilos.cartao, coleta.statusColeta === 'cancelada' && estilos.cartaoApagado]}>
      <Pressable
        onPress={aoPressionar}
        style={({ pressed }) => [estilos.cartaoLinha, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={`${paraEquipe ? `${coleta.doadora.nome}, ` : ''}${tipo}, ${quandoColeta(coleta)}, ${NOME_STATUS_COLETA[coleta.statusColeta]}`}
      >
        {/* Cor do bloco = cor do selo da situação. */}
        <View style={[estilos.blocoData, { backgroundColor: selos[COR_STATUS[coleta.statusColeta]].fundo }]}>
          {diaExibido ? (
            <>
              <Text style={estilos.blocoMes}>{diaDaSemanaCurto(diaExibido)}</Text>
              <Text style={estilos.blocoDia}>{Number(diaExibido.slice(8, 10))}</Text>
              <Text style={estilos.blocoMes}>{MESES[Number(diaExibido.slice(5, 7)) - 1].slice(0, 3)}</Text>
            </>
          ) : (
            <Ionicons name="time-outline" size={22} color={cores.tinta} />
          )}
        </View>
        <View style={estilos.cartaoTextos}>
          {/* Selo na linha do título: na coluna da direita ele espremia o bairro e o horário. */}
          <View style={estilos.linhaTitulo}>
            <Text style={[estilos.cartaoTitulo, { flex: 1 }]} numberOfLines={1}>
              {paraEquipe ? coleta.doadora.nome : tipo}
            </Text>
            <SeloColeta status={coleta.statusColeta} />
          </View>
          {paraEquipe && coleta.pediuOutraData && (
            <View style={estilos.linhaSelo}>
              <Selo texto="Pediu outra data" cor="ambar" />
            </View>
          )}
          {paraEquipe && <Text style={estilos.cartaoTexto}>{tipo}{frascos ? ` · ${frascos}` : ''}</Text>}
          <LinhaIcone icone="location-outline" texto={coleta.localColeta === 'posto' ? (coleta.nomePosto ?? 'Posto') : (coleta.bairro ?? 'Bairro não informado')} />
          <LinhaIcone icone={realizadaEm ? 'checkmark-circle-outline' : 'time-outline'} texto={quando} />
          {coleta.motivoForaDaRota && <LinhaIcone icone="calendar-outline" texto={`Fora da rota: ${coleta.motivoForaDaRota}`} />}
          {paraEquipe && coleta.confirmadaPelaDoadora && <LinhaIcone icone="checkmark-circle-outline" texto="Confirmada pela doadora" />}
          {paraEquipe && coleta.alertaDoadora && <LinhaIcone icone="alert-circle-outline" texto={TEXTO_ALERTA_DOADORA[coleta.alertaDoadora]} alerta />}
        </View>
      </Pressable>
      {acoes ? <View style={estilos.cartaoAcoes}>{acoes}</View> : null}
    </View>
  );
}

// --- Tabela (PC da equipe) ----------------------------------------------------

const COLUNAS = [
  { titulo: 'Data', flex: 1.5 },
  { titulo: 'Doadora', flex: 2.4 },
  { titulo: 'Local', flex: 2 },
  { titulo: 'Tipo', flex: 1.7 },
  { titulo: 'Situação', flex: 1.8 },
  { titulo: 'Ações', flex: 2.2 },
] as const;

/** Cabeçalho da tabela de coletas (PC). */
export function CabecalhoTabelaColetas() {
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

/** Coleta como linha de tabela (PC). */
export function LinhaColeta({ coleta, aoPressionar, acoes }: { coleta: Coleta; aoPressionar: () => void; acoes?: ReactNode }) {
  const realizadaEm = coleta.statusColeta === 'realizada' ? (coleta.registro?.dataRealizada ?? null) : null;
  const data = realizadaEm ? dataCurta(realizadaEm) : coleta.dataAgendada ? quandoColeta(coleta) : 'Sem data';
  const frascos = coleta.quantidadeFrascos ? ` · ${coleta.quantidadeFrascos} fr.` : '';
  return (
    <Pressable
      onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.linhaTabela, (pressed || hovered) && estilos.linhaDestacada]}
      accessibilityRole="button"
      accessibilityLabel={`${coleta.doadora.nome}, ${NOME_TIPO_COLETA[coleta.tipo]}, ${data}`}
    >
      {/* Até 2 linhas: em telas de ~1024 px, "Sex 23/10 · Manhã", "Coleta de leite · 4 fr." e os nomes de posto não cabem em uma. */}
      <Text style={[estilos.celula, estilos.celulaForte, { flex: COLUNAS[0].flex }]} numberOfLines={2}>{data}</Text>
      <View style={{ flex: COLUNAS[1].flex }}>
        <Text style={estilos.celula} numberOfLines={2}>{coleta.doadora.nome}</Text>
        {coleta.alertaDoadora && <Text style={[estilos.celula, estilos.textoAlerta]} numberOfLines={2}>{TEXTO_ALERTA_DOADORA[coleta.alertaDoadora]}</Text>}
      </View>
      <Text style={[estilos.celula, { flex: COLUNAS[2].flex }]} numberOfLines={2}>{coleta.localColeta === 'posto' ? (coleta.nomePosto ?? 'Posto') : (coleta.bairro ?? '—')}</Text>
      <Text style={[estilos.celula, { flex: COLUNAS[3].flex }]} numberOfLines={2}>{NOME_TIPO_COLETA[coleta.tipo]}{frascos}</Text>
      <View style={[{ flex: COLUNAS[4].flex }, estilos.selosTabela]}>
        <SeloColeta status={coleta.statusColeta} />
        {/* A doadora tocou em "Não posso nesse dia" (decisão da autora em 2026-11-20). */}
        {coleta.pediuOutraData && <Selo texto="Pediu outra data" cor="ambar" />}
      </View>
      <View style={[estilos.acoesTabela, { flex: COLUNAS[5].flex }]}>{acoes}</View>
    </Pressable>
  );
}

function LinhaIcone({ icone, texto, alerta }: { icone: 'location-outline' | 'time-outline' | 'calendar-outline' | 'checkmark-circle-outline' | 'alert-circle-outline'; texto: string; alerta?: boolean }) {
  return (
    <View style={estilos.linhaIcone}>
      <Ionicons name={icone} size={14} color={alerta ? cores.erro : cores.tintaSuave} />
      <Text style={[estilos.cartaoTexto, { flex: 1 }, alerta && estilos.textoAlerta]} numberOfLines={2}>
        {texto}
      </Text>
    </View>
  );
}

/** Botão pequeno de ação no cartão. */
export function AcaoCartao({ titulo, aoPressionar, principal }: { titulo: string; aoPressionar: () => void; principal?: boolean }) {
  return (
    <Pressable onPress={aoPressionar} hitSlop={4} style={[estilos.acao, principal && estilos.acaoPrincipal]} accessibilityRole="button">
      <Text style={[estilos.textoAcao, principal && estilos.textoAcaoPrincipal]}>{titulo}</Text>
    </Pressable>
  );
}

/** Faixa da semana do protótipo; um ponto marca os dias com coleta. */
export function FaixaDaSemana({ hoje, diasComColeta }: { hoje: string; diasComColeta: Set<string> }) {
  // Segunda-feira desta semana e os quatro dias seguintes.
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7));
  const dias = [0, 1, 2, 3, 4].map((i) => somarDias(segunda, i));

  return (
    <View style={estilos.faixa}>
      <Text style={estilos.faixaMes}>
        {MESES[Number(hoje.slice(5, 7)) - 1]} {hoje.slice(0, 4)}
      </Text>
      <Text style={estilos.faixaTitulo}>Sua agenda</Text>
      <View style={estilos.faixaDias}>
        {dias.map((iso) => {
          const ehHoje = iso === hoje;
          const temColeta = diasComColeta.has(iso);
          return (
            <View key={iso} style={[estilos.faixaDia, ehHoje && estilos.faixaHoje]} accessibilityLabel={`${dataCurta(iso)}${temColeta ? ', com coleta' : ''}`}>
              <Text style={[estilos.semana, ehHoje && estilos.textoMarcado]}>{diaDaSemanaCurto(iso)}</Text>
              <Text style={[estilos.diaMes, ehHoje && estilos.textoMarcado]}>{iso.slice(8, 10)}</Text>
              <View style={[estilos.ponto, temColeta && (ehHoje ? estilos.pontoClaro : estilos.pontoCheio)]} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Chips com os próximos dias da rota (RN01). O backend confere de novo ao salvar. */
export function EscolherDia({ dias, periodo = null, valor, aoMudar, erro }: { dias: number[] | null; periodo?: Periodo | null; valor: string | null; aoMudar: (iso: string) => void; erro?: string }) {
  // Hoje só aparece se o período ainda não acabou (o backend recusa do mesmo jeito).
  const opcoes = proximosDias(dias ? 6 : 10, dias, primeiroDiaParaAgendar(periodo));
  return (
    <View style={estilos.bloco} accessibilityRole="radiogroup" accessibilityLabel="Dia">
      <Text style={estilos.rotulo}>Dia</Text>
      <View style={estilos.linha}>
        {opcoes.map((iso) => {
          const marcado = iso === valor;
          return (
            <Pressable
              key={iso}
              onPress={() => aoMudar(iso)}
              style={[estilos.dia, marcado && estilos.diaMarcado, erro ? estilos.comErro : null]}
              accessibilityRole="radio"
              accessibilityState={{ checked: marcado }}
              accessibilityLabel={dataCurta(iso)}
            >
              <Text style={[estilos.semana, marcado && estilos.textoMarcado]}>{diaDaSemanaCurto(iso)}</Text>
              <Text style={[estilos.diaMes, marcado && estilos.textoMarcado]}>{diaMes(iso)}</Text>
            </Pressable>
          );
        })}
      </View>
      {erro && <Text style={estilos.erro}>{erro}</Text>}
    </View>
  );
}

/** Contador de frascos do protótipo. */
export function Contador({ rotulo, dica, valor, minimo, maximo, aoMudar }: { rotulo: string; dica?: string; valor: number; minimo: number; maximo: number; aoMudar: (n: number) => void }) {
  return (
    <View style={estilos.contador}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.contadorRotulo}>{rotulo}</Text>
        {dica && <Text style={estilos.contadorDica}>{dica}</Text>}
      </View>
      <Pressable onPress={() => aoMudar(Math.max(minimo, valor - 1))} disabled={valor <= minimo} style={[estilos.botaoContador, valor <= minimo && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Menos um">
        <Ionicons name="remove" size={20} color={cores.tinta} />
      </Pressable>
      <Text style={estilos.numero} accessibilityLiveRegion="polite">{valor}</Text>
      <Pressable onPress={() => aoMudar(Math.min(maximo, valor + 1))} disabled={valor >= maximo} style={[estilos.botaoContador, valor >= maximo && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Mais um">
        <Ionicons name="add" size={20} color={cores.tinta} />
      </Pressable>
    </View>
  );
}

/** Linha "rótulo: valor" (com cor, vira selo). Sem valor, não aparece. */
export function Dado({ rotulo, valor, cor }: { rotulo: string; valor: string | number | null | undefined; cor?: CorSelo }) {
  if (valor === null || valor === undefined || valor === '') return null;
  return (
    <View style={estilos.dado}>
      <Text style={estilos.dadoRotulo}>{rotulo}</Text>
      {cor ? (
        <View style={estilos.dadoSelo}>
          <Selo texto={String(valor)} cor={cor} />
        </View>
      ) : (
        <Text style={estilos.dadoValor}>{valor}</Text>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  selosTabela: { gap: 4, alignItems: 'flex-start' },
  linhaSelo: { flexDirection: 'row', marginTop: 2 },
  bloco: { marginBottom: 14 },
  rotulo: { ...rotuloMaiusculo, marginBottom: 8 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dia: { minWidth: 64, minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  diaMarcado: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  comErro: { borderColor: cores.erro, borderWidth: 2 },
  semana: { fontFamily: fontes.medio, fontSize: 12, color: cores.tintaSuave },
  diaMes: { fontFamily: fontes.semiNegrito, fontSize: 16, color: cores.tinta },
  textoMarcado: { color: cores.branco },
  erro: { color: cores.erro, fontFamily: fontes.medio, fontSize: 13, marginTop: 6 },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: cores.branco, borderRadius: 20, borderWidth: 1, borderColor: cores.borda, padding: 14, marginBottom: 14 },
  contadorRotulo: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.tinta },
  contadorDica: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, marginTop: 2 },
  botaoContador: { width: 44, height: 44, borderRadius: 22, backgroundColor: cores.cremeEscuro, alignItems: 'center', justifyContent: 'center' },
  numero: { fontFamily: fontes.titulo, fontSize: 20, color: cores.tinta, minWidth: 24, textAlign: 'center' },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, marginBottom: 10, overflow: 'hidden' },
  cartaoApagado: { opacity: 0.7 },
  cartaoLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  blocoData: { width: 56, minHeight: 64, borderRadius: 14, backgroundColor: cores.lilas, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  blocoMes: { fontFamily: fontes.medio, fontSize: 12, color: cores.tinta, textTransform: 'uppercase' },
  blocoDia: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta, lineHeight: 26 },
  cartaoTextos: { flex: 1, gap: 2 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cartaoTitulo: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  cartaoTexto: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave },
  linhaIcone: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  linhaTabela: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: cores.borda, minHeight: 56, backgroundColor: cores.branco },
  cabecalhoTabela: { backgroundColor: 'transparent', borderBottomColor: cores.bordaCampo, minHeight: 40, paddingVertical: 8 },
  tituloColuna: { ...rotuloMaiusculo },
  linhaDestacada: { backgroundColor: cores.creme },
  celula: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta },
  celulaForte: { fontFamily: fontes.semiNegrito },
  acoesTabela: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  horarioCartao: { flexDirection: 'row', gap: 12, backgroundColor: cores.azul, borderRadius: raio.medio, padding: 16, marginBottom: 14 },
  horarioIcone: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.65)', alignItems: 'center', justifyContent: 'center' },
  horarioTitulo: { ...rotuloMaiusculo, color: cores.tinta },
  horarioDias: { fontFamily: fontes.titulo, fontSize: 20, color: cores.tinta, marginTop: 2 },
  horarioHora: { fontFamily: fontes.negrito, fontSize: 17, color: cores.tinta },
  horarioDetalhe: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta, marginTop: 4 },
  horarioObs: { fontFamily: fontes.texto, fontSize: 13, color: cores.tinta, lineHeight: 18, marginTop: 6 },
  cartaoAcoes: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 12, paddingLeft: 80 },
  acao: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: cores.cremeEscuro },
  acaoPrincipal: { backgroundColor: cores.rosaForte },
  textoAcao: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.tinta },
  textoAcaoPrincipal: { color: cores.branco },
  faixa: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 14 },
  faixaMes: { ...rotuloMaiusculo },
  faixaTitulo: { fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta, marginBottom: 12 },
  faixaDias: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  faixaDia: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 14, gap: 2 },
  faixaHoje: { backgroundColor: cores.rosaForte },
  ponto: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  pontoCheio: { backgroundColor: cores.rosaForte },
  pontoClaro: { backgroundColor: cores.branco },
  dado: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  dadoRotulo: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave },
  textoAlerta: { color: cores.erro, fontFamily: fontes.semiNegrito },
  dadoSelo: { flex: 1, alignItems: 'flex-end' },
  dadoValor: { flex: 1, textAlign: 'right', fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.tinta },
});
