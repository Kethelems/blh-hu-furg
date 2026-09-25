import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Lactente } from './tipos';

/**
 * Mapa das telas e dos parâmetros de cada uma. Com isso, o TypeScript acusa uma navegação
 * para tela que não existe ou com parâmetro errado antes de o app rodar.
 */
export type Rotas = {
  // Deslogado
  BoasVindas: undefined;
  Login: undefined;
  Cadastro: undefined;
  // Logado
  Inicio: undefined;
  MeuCadastro: undefined;
  EditarDados: undefined;
  Saude: undefined;
  Bebes: undefined;
  Bebe: { lactente?: Lactente };
};

export type PropsTela<Nome extends keyof Rotas> = NativeStackScreenProps<Rotas, Nome>;
