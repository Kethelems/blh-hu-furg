import { TextStyle } from 'react-native';
import { cores } from './theme';

/**
 * Fontes do protótipo: Fraunces (títulos, serifada) e DM Sans (texto). Embutidas no app pelo
 * @expo-google-fonts, então não dependem de internet.
 *
 * Por que um nome por peso? Com fonte própria, o Android ignora fontWeight ("600" não vira
 * negrito): cada peso é um arquivo de fonte diferente. Por isso as telas usam
 * fontFamily: fontes.semiNegrito, e não fontWeight: '600'.
 */
export const fontes = {
  titulo: 'Fraunces_600SemiBold',
  tituloLeve: 'Fraunces_400Regular',
  texto: 'DMSans_400Regular',
  medio: 'DMSans_500Medium',
  semiNegrito: 'DMSans_600SemiBold',
  negrito: 'DMSans_700Bold',
} as const;

/**
 * Rótulo de campo e "sobretítulo" do protótipo: pequeno, em maiúsculas e espaçado.
 * 12 px (e não os 11 px do protótipo): os guias de acessibilidade alertam que texto muito
 * pequeno e todo em maiúsculas cansa a leitura. O contraste (marrom sobre creme) passa no nível AA.
 */
export const rotuloMaiusculo: TextStyle = {
  fontFamily: fontes.semiNegrito,
  fontSize: 12,
  letterSpacing: 1,
  textTransform: 'uppercase',
  color: cores.tintaSuave,
};
