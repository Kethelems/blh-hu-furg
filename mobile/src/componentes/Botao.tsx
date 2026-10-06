import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { useModoPC } from './LayoutWeb';
import { fontes } from '../tipografia';

interface Props {
  titulo: string;
  aoPressionar: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  variante?: 'principal' | 'secundario' | 'perigo';
}

/**
 * Botão padrão. Carregando, ignora novos toques (evita envio duplicado). Desabilitado, mostra um
 * cadeado e mantém o texto legível.
 */
export function Botao({ titulo, aoPressionar, carregando, desabilitado, variante = 'principal' }: Props) {
  const bloqueado = desabilitado && !carregando;
  // No PC, o botão tem o tamanho do texto.
  const compacto = useModoPC();
  const inativo = carregando || desabilitado;
  const corTexto = bloqueado ? cores.tintaSuave : variante === 'principal' ? cores.branco : variante === 'perigo' ? cores.erro : cores.tinta;

  return (
    <Pressable
      onPress={inativo ? undefined : aoPressionar}
      style={({ pressed }) => [estilos.base, compacto && estilos.compacto, estilos[variante], bloqueado ? estilos.bloqueado : (pressed || carregando) && estilos.apagado]}
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: carregando }}
      accessibilityLabel={titulo}
    >
      {carregando ? (
        <ActivityIndicator color={corTexto} />
      ) : (
        <View style={estilos.conteudo}>
          {bloqueado && <Ionicons name="lock-closed-outline" size={16} color={corTexto} />}
          <Text style={[estilos.texto, { color: corTexto }]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: { minHeight: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  compacto: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 28 },
  principal: { backgroundColor: cores.rosaForte },
  secundario: { backgroundColor: cores.cremeEscuro },
  // Ação destrutiva: vermelho, diferente do vinho das ações principais.
  perigo: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: cores.erro },
  apagado: { opacity: 0.6 },
  bloqueado: { backgroundColor: cores.cremeEscuro, borderWidth: 1, borderColor: cores.bordaCampo },
  conteudo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { fontSize: 15, fontFamily: fontes.semiNegrito },
});
