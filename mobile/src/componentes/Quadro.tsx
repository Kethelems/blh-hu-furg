import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

/** Bloco branco com título e, opcionalmente, um link à direita (painel e relatórios). */
export function Quadro({ titulo, acao, children }: { titulo: string; acao?: { texto: string; aoPressionar: () => void }; children: ReactNode }) {
  return (
    <View style={estilos.quadro}>
      <View style={estilos.topo}>
        <Text style={estilos.titulo} accessibilityRole="header">
          {titulo}
        </Text>
        {acao && (
          <Pressable onPress={acao.aoPressionar} hitSlop={8} accessibilityRole="link">
            <Text style={estilos.link}>{acao.texto}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  quadro: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 18, marginBottom: 16, gap: 4 },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  titulo: { fontFamily: fontes.titulo, fontSize: 19, color: cores.tinta },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
});
