import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { diaMes, numeroParaTextoBr } from '../formularios/conversores';
import { CorSelo, cores, raio, selos } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/**
 * Peças dos indicadores (UC14) e da meta (UC23): número em destaque, barra de progresso da meta
 * e gráfico de barras por dia. Feitos com View, sem biblioteca de gráficos.
 */

/** Número em destaque com rótulo e detalhe opcional. */
export function CartaoNumero({ icone, valor, rotulo, detalhe, cor = 'neutro' }: { icone: NomeIcone; valor: string; rotulo: string; detalhe?: string; cor?: CorSelo }) {
  return (
    <View style={estilos.cartao} accessible accessibilityLabel={`${rotulo}: ${valor}${detalhe ? `. ${detalhe}` : ''}`}>
      <View style={[estilos.icone, { backgroundColor: selos[cor].fundo }]}>
        <Ionicons name={icone} size={19} color={selos[cor].texto} />
      </View>
      <Text style={estilos.valor}>{valor}</Text>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      {detalhe ? <Text style={estilos.detalhe}>{detalhe}</Text> : null}
    </View>
  );
}

/** Número pequeno com rótulo embaixo (ex.: "6,1 L / doados"). claro: fundo creme, para dentro de cartões brancos. */
export function NumeroPequeno({ valor, rotulo, claro }: { valor: string; rotulo: string; claro?: boolean }) {
  return (
    <View style={[estilos.numeroPequeno, claro && estilos.numeroPequenoClaro]} accessible accessibilityLabel={`${valor} ${rotulo}`}>
      <Text style={estilos.valorPequeno}>{valor}</Text>
      <Text style={estilos.rotuloPequeno}>{rotulo}</Text>
    </View>
  );
}

/** Barra de progresso da meta. Acima de 100% fica cheia (e o texto diz o percentual real). */
export function BarraMeta({ percentual }: { percentual: number }) {
  const largura = Math.min(Math.max(percentual, 0), 100);
  return (
    <View style={estilos.trilho} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(largura) }}>
      <View style={[estilos.preenchido, { width: `${largura}%` }]} />
    </View>
  );
}

/** Barras de volume por dia. Dias sem coleta não aparecem (a lista vem só com dias que tiveram coleta). */
export function GraficoPorDia({ dados }: { dados: { data: string; volumeMl: number }[] }) {
  const maior = Math.max(...dados.map((d) => d.volumeMl), 1);
  // Muitos dias não cabem com legenda em todas as barras: mostra cerca de 8 datas e esconde os valores.
  const poucos = dados.length <= 10;
  const passo = Math.ceil(dados.length / 8);
  return (
    <View style={estilos.grafico} accessible accessibilityLabel={`Volume por dia: ${dados.map((d) => `${diaMes(d.data)}, ${numeroParaTextoBr(d.volumeMl)} ml`).join('; ')}`}>
      {dados.map((d, i) => (
        <View key={d.data} style={estilos.coluna}>
          <Text style={estilos.valorBarra} numberOfLines={1}>
            {poucos ? numeroParaTextoBr(Math.round(d.volumeMl / 100) / 10) : ''}
          </Text>
          <View style={estilos.areaBarra}>
            <View style={[estilos.barra, { height: `${Math.max((d.volumeMl / maior) * 100, 3)}%` }]} />
          </View>
          <Text style={estilos.dia} numberOfLines={1}>
            {poucos || i % passo === 0 ? diaMes(d.data) : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: { flexGrow: 1, flexBasis: 150, backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, gap: 4 },
  icone: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  valor: { fontFamily: fontes.titulo, fontSize: 26, color: cores.tinta, lineHeight: 32 },
  rotulo: { fontFamily: fontes.medio, fontSize: 13, color: cores.tintaSuave },
  detalhe: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  numeroPequeno: { flex: 1, flexBasis: 70, backgroundColor: cores.branco, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' },
  numeroPequenoClaro: { backgroundColor: cores.creme, borderWidth: 0 },
  valorPequeno: { fontFamily: fontes.titulo, fontSize: 18, color: cores.tinta },
  rotuloPequeno: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, textAlign: 'center' },
  trilho: { height: 10, borderRadius: 999, backgroundColor: 'rgba(93,80,65,0.12)', overflow: 'hidden' },
  preenchido: { height: '100%', borderRadius: 999, backgroundColor: cores.rosaForte },
  grafico: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 170, paddingTop: 4 },
  coluna: { flex: 1, maxWidth: 48, alignItems: 'center', gap: 4, height: '100%' },
  areaBarra: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  barra: { width: '100%', borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: cores.rosaMedio },
  valorBarra: { fontFamily: fontes.medio, fontSize: 10, color: cores.tintaSuave },
  dia: { ...rotuloMaiusculo, fontSize: 10, letterSpacing: 0 },
});
