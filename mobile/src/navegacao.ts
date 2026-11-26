import { NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TipoDocumento } from './tipos';

/**
 * Telas e parâmetros de cada uma, para o TypeScript acusar navegação errada. Os parâmetros são
 * ids: a tela busca o resto na API e nunca mostra uma cópia antiga do dado.
 */
export type Rotas = {
  // Deslogado
  BoasVindas: undefined;
  /** perfil só adapta os textos; quem decide o perfil é a API. */
  Login: { perfil?: 'equipe' } | undefined;
  /** google: veio do "Entrar com Google" sem cadastro (RF27); a conta fica sem senha. */
  Cadastro: { google?: { idToken: string; nome: string; email: string } } | undefined;
  PrimeiroAcesso: undefined;
  // Logado (doadora e equipe)
  /** Abas da doadora (Início, Coletas, Mensagens, Perfil). */
  Abas: NavigatorScreenParams<AbasDoadora> | undefined;
  Inicio: undefined;
  MeuCadastro: undefined;
  EditarDados: { doadoraId: number };
  Saude: { doadoraId: number };
  Bebes: { doadoraId: number };
  /** Sem lactenteId: bebê novo. */
  Bebe: { doadoraId: number; lactenteId?: number };
  Documentos: { doadoraId: number };
  /** tipoDocumento só para o título (não muda depois do envio). */
  VerDocumento: { documentoId: number; tipoDocumento: TipoDocumento };
  ColetaDetalhe: { coletaId: number };
  /** Conversa com a equipe (UC16). nome: só para o título, quando a equipe abre. */
  Conversa: { doadoraId: number; nome?: string };
  // Só doadora
  MinhasColetas: undefined;
  InformarDisponibilidade: undefined;
  Notificacoes: undefined;
  Orientacoes: undefined;
  /** Um tema das orientações (id da seção). */
  Orientacao: { id: string };
  Meta: undefined;
  // Só equipe
  /** aba: em qual aba abrir. paraMensagem: escolher a doadora para começar uma conversa (Nova mensagem). */
  Doadoras: { aba?: 'analise' | 'kit'; paraMensagem?: boolean } | undefined;
  DoadoraDetalhe: { doadoraId: number };
  CadastrarDoadora: undefined;
  /** Com doadoraId, só as coletas dessa doadora. */
  Coletas: { doadoraId?: number; aba?: 'agendar' | 'agendadas' | 'laboratorio' } | undefined;
  AgendarColeta: { coletaId: number };
  NovaVisita: { doadoraId: number };
  RegistrarColeta: { coletaId: number };
  Mensagens: undefined;
  AvisoGrupo: undefined;
  Relatorios: undefined;
  Banner: undefined;
  RelatoriosRota: undefined;
  NovoRelatorioRota: undefined;
  Administradores: undefined;
};

export type PropsTela<Nome extends keyof Rotas> = NativeStackScreenProps<Rotas, Nome>;

/** Abas da doadora (AbasDoadora.tsx). Nomes próprios para não confundir com as telas da pilha. */
export type AbasDoadora = {
  AbaInicio: undefined;
  AbaColetas: undefined;
  AbaMensagens: undefined;
  AbaPerfil: undefined;
};
