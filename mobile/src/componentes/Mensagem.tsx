import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { cores, selos } from '../theme';
import { fontes } from '../tipografia';

interface Props {
  texto: string;
  /** aviso: precisa de atenção, mas não é erro. */
  tipo?: 'erro' | 'sucesso' | 'info' | 'aviso';
}

const ICONES = { erro: 'alert-circle', sucesso: 'checkmark-circle', info: 'information-circle-outline', aviso: 'warning-outline' } as const;
const COR_ICONE = { erro: cores.erro, sucesso: cores.mentaTexto, info: cores.tinta, aviso: selos.ambar.texto } as const;

/**
 * Caixa de mensagem na tela (erro, aviso, sucesso ou informação). É anunciada pelo leitor de tela
 * e cada tipo tem um ícone, para não depender só da cor.
 */
export function Mensagem({ texto, tipo = 'erro' }: Props) {
  return (
    <View style={[estilos.caixa, estilos[tipo]]} accessibilityRole={tipo === 'erro' ? 'alert' : 'text'} accessibilityLiveRegion="polite">
      <Ionicons name={ICONES[tipo]} size={18} color={COR_ICONE[tipo]} style={estilos.icone} />
      <Text style={[estilos.texto, tipo === 'erro' && estilos.textoErro, tipo === 'sucesso' && estilos.textoSucesso]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { flexDirection: 'row', gap: 8, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, marginVertical: 10, borderWidth: 1, borderColor: cores.borda },
  icone: { marginTop: 1 },
  erro: { backgroundColor: cores.erroFundo },
  sucesso: { backgroundColor: 'rgba(205,229,212,0.55)' },
  info: { backgroundColor: 'rgba(189,218,230,0.45)' },
  aviso: { backgroundColor: selos.ambar.fundo },
  texto: { flex: 1, fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.tinta },
  textoErro: { color: cores.erro, fontFamily: fontes.medio },
  textoSucesso: { color: cores.mentaTexto },
});
