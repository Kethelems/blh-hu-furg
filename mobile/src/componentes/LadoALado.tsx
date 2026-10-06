import { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

/** Dois campos na mesma linha; com letra grande ou tela estreita, ficam um embaixo do outro. */
export function LadoALado({ children }: { children: ReactNode }) {
  const { fontScale, width } = useWindowDimensions();
  const empilhar = fontScale > 1.2 || width < 340;
  return <View style={empilhar ? undefined : estilos.linha}>{empilhar ? children : emMetades(children)}</View>;
}

function emMetades(children: ReactNode) {
  return (Array.isArray(children) ? children : [children]).map((filho, i) => (
    <View key={i} style={estilos.metade}>
      {filho}
    </View>
  ));
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: 10 },
  metade: { flex: 1 },
});
