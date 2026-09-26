import { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

/**
 * Dois campos curtos na mesma linha (.grid2 do protótipo), ex.: CPF + data de nascimento.
 *
 * Se a pessoa aumentou o tamanho da letra no celular (acessibilidade) ou a tela é estreita,
 * os campos voltam a ficar um embaixo do outro, para o texto não ficar espremido.
 */
export function LadoALado({ children }: { children: ReactNode }) {
  const { fontScale, width } = useWindowDimensions();
  const empilhar = fontScale > 1.2 || width < 340;
  return <View style={empilhar ? undefined : estilos.linha}>{empilhar ? children : emMetades(children)}</View>;
}

// Cada filho ocupa metade da linha.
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
