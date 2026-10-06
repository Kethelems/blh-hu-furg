import { Ionicons } from '@expo/vector-icons';
import { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cores } from '../theme';
import { SECOES, useModoPC } from './LayoutWeb';
import { LARGURA_MAXIMA } from './Tela';
import { fontes } from '../tipografia';

/**
 * Cabeçalho do protótipo: seta de voltar e título. O círculo tem 34 px, mas a área de toque tem
 * 48 px (hitSlop), o mínimo recomendado pelo Android e pelo iOS.
 */
export function Cabecalho({ navigation, options, back, route }: NativeStackHeaderProps) {
  const { top } = useSafeAreaInsets();
  const modoPC = useModoPC();
  const titulo = typeof options.title === 'string' ? options.title : '';

  // No PC, o painel não tem cabeçalho e as telas de seção não têm "voltar" (a barra lateral cuida disso).
  if (modoPC && route.name === 'Inicio') return <View style={estilos.espacoPC} />;
  const mostrarVoltar = back && !(modoPC && SECOES.some((s) => s.rota === route.name));

  return (
    <View style={[estilos.barra, { paddingTop: top + 10 }, modoPC && estilos.barraPC]}>
      {mostrarVoltar && (
        <Pressable
          onPress={navigation.goBack}
          hitSlop={7}
          style={({ pressed }) => [estilos.voltar, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={18} color={cores.tinta} />
        </Pressable>
      )}
      {titulo !== '' && (
        <Text style={[estilos.titulo, modoPC && estilos.tituloPC]} numberOfLines={1} accessibilityRole="header">
          {titulo}
        </Text>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 8, backgroundColor: cores.creme, width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center' },
  // No PC, alinhado à esquerda com o conteúdo.
  barraPC: { maxWidth: '100%', alignSelf: 'stretch', paddingHorizontal: 32, paddingTop: 24, paddingBottom: 4 },
  espacoPC: { height: 12, backgroundColor: cores.creme },
  voltar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: cores.cremeEscuro,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { flex: 1, fontFamily: fontes.semiNegrito, fontSize: 18, color: cores.tinta },
  tituloPC: { fontFamily: fontes.titulo, fontSize: 26 },
});
