import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

interface Props extends TextInputProps {
  rotulo: string;
  erro?: string;
  dica?: string;
  obrigatorio?: boolean;
}

/**
 * Campo de texto com rótulo, dica e erro logo abaixo, junto do campo com problema.
 * Acessibilidade: contorno com contraste de 3:1, borda de foco e erro com ícone além da cor.
 */
export const Campo = forwardRef<TextInput, Props>(function Campo({ rotulo, erro, dica, obrigatorio, style, onFocus, onBlur, ...props }, ref) {
  const [focado, setFocado] = useState(false);

  return (
    <View style={estilos.bloco}>
      <Text style={estilos.rotulo}>
        {rotulo}
        {obrigatorio && <Text style={estilos.obrigatorio}> *</Text>}
      </Text>
      <TextInput
        ref={ref}
        style={[
          estilos.entrada,
          focado && estilos.focado,
          erro ? estilos.entradaComErro : null,
          props.editable === false && estilos.desabilitado,
          style,
        ]}
        placeholderTextColor={cores.tintaSuave}
        accessibilityLabel={rotulo}
        accessibilityHint={erro ?? dica}
        onFocus={(e) => {
          setFocado(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocado(false);
          onBlur?.(e);
        }}
        {...props}
      />
      {erro ? (
        <View style={estilos.linhaErro}>
          <Ionicons name="alert-circle" size={15} color={cores.erro} />
          <Text style={estilos.erro}>{erro}</Text>
        </View>
      ) : dica ? (
        <Text style={estilos.dica}>{dica}</Text>
      ) : null}
    </View>
  );
});

const estilos = StyleSheet.create({
  bloco: { marginBottom: 14 },
  rotulo: { ...rotuloMaiusculo, marginBottom: 6 },
  obrigatorio: { color: cores.erro },
  entrada: {
    minHeight: 48,
    backgroundColor: cores.campo,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    borderRadius: raio.pequeno,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fontes.texto,
    fontSize: 15,
    color: cores.tinta,
  },
  // O padding diminui 1 px para o texto não se mover com a borda de 2 px.
  focado: { borderColor: cores.foco, borderWidth: 2, paddingHorizontal: 13 },
  entradaComErro: { borderColor: cores.erro, borderWidth: 2, paddingHorizontal: 13 },
  desabilitado: { backgroundColor: cores.cremeEscuro, color: cores.tintaSuave },
  linhaErro: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  erro: { flex: 1, color: cores.erro, fontFamily: fontes.medio, fontSize: 13 },
  dica: { color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 12, marginTop: 4 },
});
