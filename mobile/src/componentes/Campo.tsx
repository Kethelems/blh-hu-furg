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
 * Campo de texto padrão: rótulo, entrada, dica e mensagem de erro logo abaixo.
 * O erro aparece junto do campo com problema, e não num alerta genérico, para a pessoa
 * saber exatamente o que corrigir.
 *
 * Acessibilidade:
 * - contorno com contraste mínimo de 3:1 (dá para ver onde tocar);
 * - o campo em que a pessoa está digitando ganha borda vinho mais grossa (indicador de foco);
 * - erro em vermelho COM ícone: a informação não depende só da cor.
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
  // Borda de 2 px (o padding diminui 1 px para o texto não "pular" ao focar).
  focado: { borderColor: cores.foco, borderWidth: 2, paddingHorizontal: 13 },
  entradaComErro: { borderColor: cores.erro, borderWidth: 2, paddingHorizontal: 13 },
  desabilitado: { backgroundColor: cores.cremeEscuro, color: cores.tintaSuave },
  linhaErro: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  erro: { flex: 1, color: cores.erro, fontFamily: fontes.medio, fontSize: 13 },
  dica: { color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 12, marginTop: 4 },
});
