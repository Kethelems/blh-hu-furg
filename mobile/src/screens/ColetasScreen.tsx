import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AcaoCartao, CabecalhoTabelaColetas, CartaoColeta, LinhaColeta, quandoColeta } from '../componentes/Coletas';
import { useModoPC } from '../componentes/LayoutWeb';
import { AbasFiltro, CampoBusca, ChipsEscolha, ListaPaginada, TopoLista } from '../componentes/Lista';
import { dataCurta, proximosDias } from '../formularios/conversores';
import { useComEspera, useListaPaginada } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarColetas } from '../services/coletas';
import { cores } from '../theme';
import { rotuloMaiusculo } from '../tipografia';

/** Abas da agenda da equipe (UC10, UC11, UC17). */
const ABAS = [
  { chave: 'agendar', rotulo: 'A agendar', cor: 'ambar', filtro: { statusColeta: 'solicitada' }, vazio: 'Nenhum pedido aguardando agendamento.' },
  { chave: 'agendadas', rotulo: 'Agendadas', cor: 'azul', filtro: { statusColeta: 'agendada' }, vazio: 'Nenhuma coleta agendada.' },
  { chave: 'laboratorio', rotulo: 'Laboratório', cor: 'ambar', filtro: { statusColeta: 'realizada', tipo: 'coleta_leite', resultadoLaboratorio: 'aguardando' }, vazio: 'Nenhum frasco aguardando o resultado do laboratório.' },
  { chave: 'realizadas', rotulo: 'Realizadas', cor: 'verde', filtro: { statusColeta: 'realizada' }, vazio: 'Nenhuma coleta realizada ainda.' },
  { chave: 'canceladas', rotulo: 'Canceladas', cor: 'cinza', filtro: { statusColeta: 'cancelada' }, vazio: 'Nenhuma coleta cancelada.' },
  { chave: 'todas', rotulo: 'Todas', cor: 'neutro', filtro: {}, vazio: 'Nenhuma coleta.' },
] as const;

const POR_PAGINA = 30;
// Dias de rota (segunda, quarta e sexta) para o filtro por dia.
const DIAS_DE_ROTA = [1, 3, 5];

export function ColetasScreen({ navigation, route }: PropsTela<'Coletas'>) {
  const doadoraId = route.params?.doadoraId;
  const tabela = useModoPC(); // no PC, a agenda é uma tabela
  // Vindo do cadastro de uma doadora, abre em "Todas"; vindo do painel, na aba pedida.
  const [aba, setAba] = useState<(typeof ABAS)[number]>(ABAS.find((a) => a.chave === route.params?.aba) ?? (doadoraId ? ABAS[5] : ABAS[0]));
  const [bairro, setBairro] = useState('');
  const bairroAplicado = useComEspera(bairro);
  const [dia, setDia] = useState<string | null>(null);
  // O filtro por dia só vale nas agendadas.
  const filtroDia = aba.chave === 'agendadas' && dia ? dia : undefined;

  const buscar = useCallback(
    (page: number) =>
      listarColetas({ ...aba.filtro, bairro: bairroAplicado || undefined, dataInicio: filtroDia, dataFim: filtroDia, doadoraId, page, pageSize: POR_PAGINA }),
    [aba, bairroAplicado, filtroDia, doadoraId],
  );
  const lista = useListaPaginada(buscar);
  const agruparPorDia = aba.chave === 'agendadas';

  return (
    <View style={estilos.tela}>
      <TopoLista>
        <CampoBusca valor={bairro} aoMudar={setBairro} placeholder="Filtrar por bairro..." rotulo="Filtrar por bairro" />
        <AbasFiltro abas={ABAS} ativa={aba} aoMudar={setAba} />
        {aba.chave === 'agendadas' && (
          <ChipsEscolha<string | null> opcoes={[{ valor: null, rotulo: 'Todos os dias' }, ...proximosDias(6, DIAS_DE_ROTA).map((d) => ({ valor: d, rotulo: dataCurta(d) }))]} valor={dia} aoMudar={setDia} />
        )}
      </TopoLista>

      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'coleta' : 'coletas'}`}
        cabecalho={tabela ? <CabecalhoTabelaColetas /> : undefined}
        vazio={bairroAplicado ? `Nenhuma coleta no bairro "${bairroAplicado}".` : aba.vazio}
        renderItem={(item, index) => {
          // Agendadas: um título para cada dia.
          const diaNovo = agruparPorDia && item.dataAgendada !== lista.itens[index - 1]?.dataAgendada;
          // Ação principal direto no cartão, como no protótipo.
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
          const abrir = () => navigation.navigate('ColetaDetalhe', { coletaId: item.id });
          return (
            <View>
              {diaNovo && <Text style={estilos.tituloDia}>{quandoColeta({ dataAgendada: item.dataAgendada, periodo: null })}</Text>}
              {tabela ? <LinhaColeta coleta={item} aoPressionar={abrir} acoes={acoes} /> : <CartaoColeta coleta={item} paraEquipe aoPressionar={abrir} acoes={acoes} />}
            </View>
          );
        }}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  tituloDia: { ...rotuloMaiusculo, marginTop: 10, marginBottom: 6 },
});
