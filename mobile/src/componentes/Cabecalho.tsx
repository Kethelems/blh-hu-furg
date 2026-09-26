import { Ionicons } from '@expo/vector-icons';
import { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cores } from '../theme';
import { LARGURA_MAXIMA } from './Tela';
import { fontes } from '../tipografia';

/**
 * Cabeçalho do protótipo (.topbar): seta de voltar num círculo creme + título.
 *
 * Continua sendo o cabeçalho da navegação nativa (só troca o desenho): o botão "voltar" do
 * Android e o gesto de deslizar do iPhone continuam funcionando.
 * O círculo tem 34 px, como no protótipo, mas a ÁREA DE TOQUE tem 48 px (hitSlop), que é o
 * mínimo recomendado pelos guias do Android e do iPhone para um dedo acertar sem esforço.
 */
export function Cabecalho({ navigation, options, back }: NativeStackHeaderProps) {
  const { top } = useSafeAreaInsets();
  const titulo = typeof options.title === 'string' ? options.title : '';

  return (
    <View style={[estilos.barra, { paddingTop: top + 10 }]}>
      {back && (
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
        <Text style={estilos.titulo} numberOfLines={1} accessibilityRole="header">
          {titulo}
        </Text>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 8, backgroundColor: cores.creme, width: '100%', maxWidth: LARGURA_MAXIMA, alignSelf: 'center' },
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
});
