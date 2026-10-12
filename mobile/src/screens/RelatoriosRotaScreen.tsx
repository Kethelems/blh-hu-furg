import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { ListaPaginada, TopoLista } from '../componentes/Lista';
import { dataPorExtenso, litros, numeroParaTextoBr } from '../formularios/conversores';
import { useListaPaginada } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarRelatoriosRota } from '../services/relatoriosRota';
import { cores, raio } from '../theme';
import { RelatorioRota } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

const graus = (valor: number | null) => (valor === null ? '—' : `${numeroParaTextoBr(valor)} °C`);

/** Relatórios da rota (UC18), do mais recente para o mais antigo. */
export function RelatoriosRotaScreen({ navigation }: PropsTela<'RelatoriosRota'>) {
  const buscar = useCallback((page: number) => listarRelatoriosRota(page, 20), []);
  const lista = useListaPaginada(buscar);

  return (
    <View style={estilos.tela}>
      <TopoLista>
        <View style={estilos.acao}>
          <Botao titulo="+ Novo relatório da rota" aoPressionar={() => navigation.navigate('NovoRelatorioRota')} />
        </View>
      </TopoLista>
      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'relatório' : 'relatórios'}`}
        vazio="Nenhum relatório de rota ainda. Registre no fim de cada rota de coleta em casa."
        renderItem={(r) => <CartaoRelatorio relatorio={r} />}
      />
    </View>
  );
}

function CartaoRelatorio({ relatorio: r }: { relatorio: RelatorioRota }) {
  const equipe = [r.profissional1, r.profissional2].filter(Boolean).join(' e ');
  const horario = r.horaSaida || r.horaRetorno ? `${r.horaSaida ?? '?'} às ${r.horaRetorno ?? '?'}` : null;
  return (
    <View style={estilos.cartao}>
      <Text style={estilos.data}>{dataPorExtenso(r.data)}</Text>
      <Text style={estilos.linha}>{[r.placaVeiculo, equipe].filter(Boolean).join(' · ') || 'Veículo e equipe não informados'}</Text>
      <View style={estilos.numeros}>
        <Numero rotulo="Visitas" valor={r.totalVisitasEfetuadas === null ? '—' : String(r.totalVisitasEfetuadas)} />
        <Numero rotulo="Leite" valor={r.volumeTotalLeiteMl === null ? '—' : litros(r.volumeTotalLeiteMl)} />
        <Numero rotulo="Km rodados" valor={r.kmRodados === null ? '—' : String(r.kmRodados)} />
        <Numero rotulo="Horário" valor={horario ?? '—'} />
      </View>
      <Text style={estilos.detalhe}>
        Veículo: saída {graus(r.temperaturaSaidaVeiculo)} · chegada {graus(r.temperaturaChegadaVeiculo)}
      </Text>
      {r.caixasTermicas.map((c, i) => (
        <Text key={i} style={estilos.detalhe}>
          Caixa {c.numero ?? i + 1}: saída {graus(c.temperaturaSaida)} · chegada {graus(c.temperaturaChegada)}
        </Text>
      ))}
      {r.observacoes ? <Text style={estilos.detalhe}>Observações: {r.observacoes}</Text> : null}
    </View>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.numero}>
      <Text style={estilos.valorNumero}>{valor}</Text>
      <Text style={estilos.rotuloNumero}>{rotulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  acao: { alignSelf: 'flex-start', minWidth: 240 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 10, gap: 6 },
  data: { fontFamily: fontes.titulo, fontSize: 18, color: cores.tinta },
  linha: { fontFamily: fontes.medio, fontSize: 14, color: cores.tinta },
  numeros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  numero: { flexGrow: 1, flexBasis: 70, backgroundColor: cores.creme, borderRadius: raio.pequeno, padding: 8 },
  valorNumero: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  rotuloNumero: { ...rotuloMaiusculo, fontSize: 10 },
  detalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave },
});
