import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Documento, Lactente } from './tipos';

/**
 * Mapa das telas e dos parâmetros de cada uma. Com isso, o TypeScript acusa uma navegação
 * para tela que não existe ou com parâmetro errado antes de o app rodar.
 *
 * As telas de edição recebem "doadoraId": a mesma tela serve para a doadora (o próprio id)
 * e para a equipe (id de qualquer doadora). Quem pode o quê o backend confere de novo.
 */
export type Rotas = {
  // Deslogado
  BoasVindas: undefined;
  Login: undefined;
  Cadastro: undefined;
  // Logado (doadora e equipe)
  Inicio: undefined;
  MeuCadastro: undefined;
  EditarDados: { doadoraId: number };
  Saude: { doadoraId: number };
  Bebes: { doadoraId: number };
  Bebe: { doadoraId: number; lactente?: Lactente };
  Documentos: { doadoraId: number };
  VerDocumento: { documento: Documento };
  // Só equipe
  Doadoras: undefined;
  DoadoraDetalhe: { doadoraId: number };
  CadastrarDoadora: undefined;
};

export type PropsTela<Nome extends keyof Rotas> = NativeStackScreenProps<Rotas, Nome>;
