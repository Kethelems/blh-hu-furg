import { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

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
 */
export const Campo = forwardRef<TextInput, Props>(function Campo({ rotulo, erro, dica, obrigatorio, style, ...props }, ref) {
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.rotulo}>
        {rotulo}
        {obrigatorio && <Text style={estilos.obrigatorio}> *</Text>}
      </Text>
      <TextInput
        ref={ref}
        style={[estilos.entrada, erro ? estilos.entradaComErro : null, props.editable === false && estilos.desabilitado, style]}
        placeholderTextColor={cores.tintaSuave}
        accessibilityLabel={rotulo}
        accessibilityHint={erro ?? dica}
        {...props}
      />
      {erro ? <Text style={estilos.erro}>{erro}</Text> : dica ? <Text style={estilos.dica}>{dica}</Text> : null}
    </View>
  );
});

const estilos = StyleSheet.create({
  bloco: { marginBottom: 14 },
  rotulo: { fontSize: 13, fontFamily: fontes.semiNegrito, color: cores.tinta, marginBottom: 6 },
  obrigatorio: { color: cores.rosaForte },
  entrada: {
    minHeight: 48,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raio.pequeno,
    paddingHorizontal: 14,
    fontFamily: fontes.texto, fontSize: 15,
    color: cores.tinta,
  },
  entradaComErro: { borderColor: cores.rosaForte, borderWidth: 1.5 },
  desabilitado: { backgroundColor: cores.cremeEscuro, color: cores.tintaSuave },
  erro: { color: cores.rosaForte, fontFamily: fontes.texto, fontSize: 13, marginTop: 4 },
  dica: { color: cores.tintaSuave, fontFamily: fontes.texto, fontSize: 12, marginTop: 4 },
});
