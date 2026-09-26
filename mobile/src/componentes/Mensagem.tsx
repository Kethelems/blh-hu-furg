import { StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { fontes } from '../tipografia';

interface Props {
  texto: string;
  tipo?: 'erro' | 'sucesso' | 'info';
}

/**
 * Caixa de aviso dentro da tela (erro da API, confirmação de salvamento, informação).
 * Fica visível até a pessoa agir, ao contrário de um alerta que some, e é anunciada
 * pelo leitor de tela (accessibilityLiveRegion).
 */
export function Mensagem({ texto, tipo = 'erro' }: Props) {
  return (
    <View style={[estilos.caixa, estilos[tipo]]} accessibilityRole={tipo === 'erro' ? 'alert' : 'text'} accessibilityLiveRegion="polite">
      <Text style={[estilos.texto, tipo === 'erro' && estilos.textoErro, tipo === 'sucesso' && estilos.textoSucesso]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  // Cores dos avisos do protótipo: .info-blue (informação), .info-mint (sucesso).
  caixa: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 15, marginVertical: 10, borderWidth: 1, borderColor: cores.borda },
  erro: { backgroundColor: cores.erroFundo },
  sucesso: { backgroundColor: 'rgba(205,229,212,0.55)' },
  info: { backgroundColor: 'rgba(189,218,230,0.45)' },
  texto: { fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.tinta },
  textoErro: { color: cores.rosaForte },
  textoSucesso: { color: cores.mentaTexto },
});
