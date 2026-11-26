import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ItemLista } from '../componentes/ItemLista';
import { AbasFiltro, CampoBusca, ListaPaginada, TopoLista } from '../componentes/Lista';
import { SeloSituacao } from '../componentes/Selo';
import { numeroParaTextoBr } from '../formularios/conversores';
import { useComEspera, useListaPaginada } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarDoadoras } from '../services/doadoras';
import { cores } from '../theme';
import { DoadoraResumo } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Abas da lista de doadoras. Cada aba filtra pelos dois status sem misturá-los (ex.: "Em análise"
 * é cadastro ativo com aptidão pendente; "Inativas" é cadastro arquivado).
 */
const ABAS = [
  { chave: 'analise', rotulo: 'Em análise', cor: 'ambar', filtro: { statusCadastro: 'ativo', statusAptidao: 'pendente' }, vazio: 'Nenhuma doadora aguardando análise.' },
  { chave: 'kit', rotulo: 'Aguardando kit', cor: 'ambar', filtro: { aguardandoKit: true }, vazio: 'Nenhuma doadora aguardando a entrega do kit.' },
  { chave: 'aptas', rotulo: 'Aptas', cor: 'verde', filtro: { statusCadastro: 'ativo', statusAptidao: 'apta' }, vazio: 'Nenhuma doadora apta no momento.' },
  { chave: 'naoAptas', rotulo: 'Não aptas', cor: 'vermelho', filtro: { statusCadastro: 'ativo', statusAptidao: 'nao_apta' }, vazio: 'Nenhuma doadora não apta.' },
  { chave: 'inativas', rotulo: 'Inativas', cor: 'cinza', filtro: { statusCadastro: 'arquivado' }, vazio: 'Nenhum cadastro inativo.' },
  { chave: 'todas', rotulo: 'Todas', cor: 'neutro', filtro: {}, vazio: 'Nenhuma doadora cadastrada ainda.' },
] as const;

const POR_PAGINA = 20;

export function DoadorasScreen({ navigation, route }: PropsTela<'Doadoras'>) {
  const { width: largura } = useWindowDimensions();
  // "Nova mensagem" (Mensagens): escolhe a doadora e abre a conversa, em vez do cadastro. Abre em
  // "Todas" porque a equipe pode escrever a qualquer doadora, não só às que estão em análise.
  const paraMensagem = route.params?.paraMensagem === true;
  // Vindo do painel, abre na aba pedida.
  const [aba, setAba] = useState<(typeof ABAS)[number]>(
    ABAS.find((a) => a.chave === (paraMensagem ? 'todas' : route.params?.aba)) ?? ABAS[0],
  );
  const [busca, setBusca] = useState('');
  const buscaAplicada = useComEspera(busca);

  const buscar = useCallback(
    (page: number) => listarDoadoras({ ...aba.filtro, busca: buscaAplicada || undefined, page, pageSize: POR_PAGINA }),
    [aba, buscaAplicada],
  );
  const lista = useListaPaginada(buscar);
  // Tela larga (RNF01): a lista vira tabela.
  const tabela = largura >= 760;

  return (
    <View style={estilos.tela}>
      <TopoLista>
        <CampoBusca valor={busca} aoMudar={setBusca} placeholder="Buscar por nome, bairro ou CPF..." rotulo="Buscar doadora" />
        <AbasFiltro abas={ABAS} ativa={aba} aoMudar={setAba} />
      </TopoLista>

      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'doadora' : 'doadoras'}`}
        cabecalho={tabela ? <CabecalhoTabela /> : undefined}
        vazio={buscaAplicada ? `Nenhuma doadora encontrada para "${buscaAplicada}".` : aba.vazio}
        renderItem={(item) => {
          // replace: ao voltar da conversa, a equipe cai em Mensagens, não na lista de escolha.
          const abrir = paraMensagem
            ? () => navigation.replace('Conversa', { doadoraId: item.id, nome: item.nome })
            : () => navigation.navigate('DoadoraDetalhe', { doadoraId: item.id });
          return tabela ? <LinhaTabela doadora={item} aoPressionar={abrir} /> : <ItemDoadora doadora={item} aoPressionar={abrir} />;
        }}
      />
    </View>
  );
}

const distancia = (km: number | null) => (km === null ? null : `${numeroParaTextoBr(km)} km`);

function ItemDoadora({ doadora, aoPressionar }: { doadora: DoadoraResumo; aoPressionar: () => void }) {
  const local = [doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || 'Endereço não informado';
  const km = distancia(doadora.distanciaKmBlh);
  return (
    <ItemLista
      icone="person-outline"
      titulo={doadora.nome}
      descricao={`${local}${km ? ` · ${km}` : ''}\n${doadora.matricula ? `Matrícula ${doadora.matricula}` : 'Sem matrícula'}`}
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
      <Text style={[estilos.celula, { flex: COLUNAS[2].flex }]}>{distancia(doadora.distanciaKmBlh) ?? '—'}</Text>
      <Text style={[estilos.celula, { flex: COLUNAS[3].flex }]}>{doadora.matricula ?? '—'}</Text>
      <View style={{ flex: COLUNAS[4].flex }}>
        <SeloSituacao statusCadastro={doadora.statusCadastro} statusAptidao={doadora.statusAptidao} kitEntregue={doadora.kitEntregue} />
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  linhaTabela: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: cores.borda, minHeight: 52 },
  cabecalhoTabela: { borderBottomColor: cores.bordaCampo, minHeight: 40, paddingVertical: 8 },
  tituloColuna: { ...rotuloMaiusculo },
  linhaDestacada: { backgroundColor: cores.cremeEscuro },
  celula: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta },
  celulaNome: { fontFamily: fontes.semiNegrito },
});
