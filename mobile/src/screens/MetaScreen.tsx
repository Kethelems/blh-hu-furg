import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { BarraMeta } from '../componentes/Indicadores';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { nomeDoMes, numeroParaTextoBr } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { buscarMetaAtual } from '../services/indicadores';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

const litrosTexto = (valor: number) => `${numeroParaTextoBr(Math.round(valor * 10) / 10)} L`;

/** Meta de captação do mês e quanto o BLH já captou (UC23). Só totais do BLH, nada de outras doadoras. */
export function MetaScreen() {
  const { dados, erro, carregando, recarregar } = useCarregar(buscarMetaAtual);

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!dados) return null;

  const { litrosMeta, litrosCaptados, percentualAtingido } = dados;
  const restante = litrosMeta === null ? 0 : Math.max(litrosMeta - litrosCaptados, 0);

  return (
    <Tela>
      <LinearGradient colors={[cores.rosaClaro, cores.rosa]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.cartao}>
        <Text style={estilos.rotulo}>Captado em {nomeDoMes(dados.mes)}</Text>
        <Text style={estilos.numero}>{litrosTexto(litrosCaptados)}</Text>
        {litrosMeta === null ? (
          <Text style={estilos.texto}>A equipe do BLH ainda não definiu a meta deste mês.</Text>
        ) : (
          <>
            <Text style={estilos.texto}>de uma meta de {litrosTexto(litrosMeta)}</Text>
            <View style={estilos.barra}>
              <BarraMeta percentual={percentualAtingido ?? 0} />
            </View>
            <View style={estilos.linha}>
              <Text style={estilos.detalhe}>{restante > 0 ? `${litrosTexto(restante)} restantes` : 'Meta alcançada!'}</Text>
              <Text style={estilos.detalhe}>{numeroParaTextoBr(percentualAtingido ?? 0)}% concluído</Text>
            </View>
          </>
        )}
      </LinearGradient>

      <Mensagem tipo="info" texto="Toda gota importa. A meta muda mês a mês, conforme a necessidade dos bebês atendidos pelo banco de leite. Continue doando do jeito que puder!" />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  cartao: { borderRadius: raio.grande, padding: 22, marginBottom: 12, gap: 2 },
  rotulo: { ...rotuloMaiusculo, color: cores.tinta },
  numero: { fontFamily: fontes.titulo, fontSize: 38, color: cores.tinta, marginTop: 4 },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta },
  barra: { marginTop: 14 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  detalhe: { fontFamily: fontes.medio, fontSize: 12, color: cores.tinta },
});
