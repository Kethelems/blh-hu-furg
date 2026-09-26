import { StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '../theme';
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
      <Text style={[estilos.texto, tipo === 'erro' && estilos.textoErro]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderRadius: raio.pequeno, padding: 12, marginVertical: 10 },
  erro: { backgroundColor: cores.erroFundo },
  sucesso: { backgroundColor: '#e3f1e6' },
  info: { backgroundColor: '#ece7f5' },
  texto: { fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.tinta },
  textoErro: { color: cores.rosaForte },
});
