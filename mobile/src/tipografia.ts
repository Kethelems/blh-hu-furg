import { TextStyle } from 'react-native';
import { cores } from './theme';

/**
 * Fontes do protótipo (Fraunces nos títulos, DM Sans no texto), embutidas no app. Cada peso é uma
 * fonte própria porque o Android ignora fontWeight em fontes carregadas.
 */
export const fontes = {
  titulo: 'Fraunces_600SemiBold',
  tituloLeve: 'Fraunces_400Regular',
  texto: 'DMSans_400Regular',
  medio: 'DMSans_500Medium',
  semiNegrito: 'DMSans_600SemiBold',
  negrito: 'DMSans_700Bold',
} as const;

/** Rótulo pequeno em maiúsculas. 12 px em vez dos 11 do protótipo, por legibilidade. */
export const rotuloMaiusculo: TextStyle = {
  fontFamily: fontes.semiNegrito,
  fontSize: 12,
  letterSpacing: 1,
  textTransform: 'uppercase',
  color: cores.tintaSuave,
};
