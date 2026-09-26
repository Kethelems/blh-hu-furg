import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { cores } from '../theme';
import { fontes } from '../tipografia';

interface Props {
  titulo: string;
  aoPressionar: () => void;
  carregando?: boolean;
  desabilitado?: boolean;
  variante?: 'principal' | 'secundario' | 'perigo';
}

/**
 * Botão padrão. Enquanto "carregando", mostra o indicador e ignora novos toques: evita
 * enviar o mesmo formulário duas vezes com toques rápidos (prevenção de duplo clique).
 */
export function Botao({ titulo, aoPressionar, carregando, desabilitado, variante = 'principal' }: Props) {
  const inativo = carregando || desabilitado;
  const corTexto = variante === 'principal' ? cores.branco : variante === 'perigo' ? cores.erro : cores.tinta;

  return (
    <Pressable
      onPress={inativo ? undefined : aoPressionar}
      style={({ pressed }) => [estilos.base, estilos[variante], (pressed || inativo) && estilos.apagado]}
      accessibilityRole="button"
      accessibilityState={{ disabled: inativo, busy: carregando }}
      accessibilityLabel={titulo}
    >
      {carregando ? <ActivityIndicator color={corTexto} /> : <Text style={[estilos.texto, { color: corTexto }]}>{titulo}</Text>}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: { minHeight: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  principal: { backgroundColor: cores.rosaForte },
  secundario: { backgroundColor: cores.cremeEscuro },
  // Ação destrutiva (inativar): vermelho próprio, diferente do vinho das ações principais.
  perigo: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: cores.erro },
  apagado: { opacity: 0.6 },
  texto: { fontSize: 15, fontFamily: fontes.semiNegrito },
});
