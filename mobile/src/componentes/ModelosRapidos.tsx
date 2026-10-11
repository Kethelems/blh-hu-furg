import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { ModeloMensagem } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Modelos de mensagem da equipe (RF14) em chips. Tocar coloca o texto no campo para editar antes
 * de enviar. rolagem: uma linha que rola para o lado (no chat, para não ocupar a tela).
 */
export function ModelosRapidos({ modelos, aoEscolher, rolagem }: { modelos: ModeloMensagem[]; aoEscolher: (texto: string) => void; rolagem?: boolean }) {
  const chips = modelos.map((m) => (
    <Pressable key={m.id} onPress={() => aoEscolher(m.texto)} style={estilos.chip} accessibilityRole="button" accessibilityHint="Coloca o texto do modelo no campo para editar">
      <Text style={estilos.texto}>{m.titulo}</Text>
    </Pressable>
  ));
  return rolagem ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.linha} keyboardShouldPersistTaps="handled">
      {chips}
    </ScrollView>
  ) : (
    <View style={[estilos.linha, estilos.quebra]}>{chips}</View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: 8 },
  quebra: { flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: cores.bordaCampo, backgroundColor: cores.cartao },
  texto: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta },
});
