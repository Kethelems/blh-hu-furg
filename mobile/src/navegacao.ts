import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TipoDocumento } from './tipos';

/**
 * Mapa das telas e dos parâmetros de cada uma. Com isso, o TypeScript acusa uma navegação
 * para tela que não existe ou com parâmetro errado antes de o app rodar.
 *
 * As telas de edição recebem "doadoraId": a mesma tela serve para a doadora (o próprio id)
 * e para a equipe (id de qualquer doadora). Quem pode o quê o backend confere de novo.
 *
 * O parâmetro IDENTIFICA o dado, não o carrega: passa-se o id e a tela busca o resto na API.
 * Assim a tela nunca mostra uma cópia antiga do dado que veio da tela anterior.
 */
export type Rotas = {
  // Deslogado
  BoasVindas: undefined;
  /** perfil: só ADAPTA os textos da tela (quem decide o perfil é a API, pela conta que entrou). */
  Login: { perfil?: 'equipe' } | undefined;
  Cadastro: undefined;
  PrimeiroAcesso: undefined;
  // Logado (doadora e equipe)
  Inicio: undefined;
  MeuCadastro: undefined;
  EditarDados: { doadoraId: number };
  Saude: { doadoraId: number };
  Bebes: { doadoraId: number };
  /** Sem lactenteId = adicionar bebê novo. */
  Bebe: { doadoraId: number; lactenteId?: number };
  Documentos: { doadoraId: number };
  /** tipoDocumento vai junto só para o título: ele nunca muda depois do envio. */
  VerDocumento: { documentoId: number; tipoDocumento: TipoDocumento };
  /** Detalhe de uma coleta: a doadora vê a dela; a equipe vê e age (agendar, registrar...). */
  ColetaDetalhe: { coletaId: number };
  // Só doadora
  MinhasColetas: undefined;
  InformarDisponibilidade: undefined;
  // Só equipe
  /** aba: em qual aba abrir (ex.: atalho "Kits a entregar" do painel). */
  Doadoras: { aba?: 'analise' | 'kit' } | undefined;
  DoadoraDetalhe: { doadoraId: number };
  CadastrarDoadora: undefined;
  /** Agenda da equipe. Com doadoraId: só as coletas daquela doadora. aba: em qual aba abrir (ex.: atalho do painel). */
  Coletas: { doadoraId?: number; aba?: 'agendar' | 'agendadas' | 'laboratorio' } | undefined;
  /** Agendar ou remarcar uma coleta existente (RN01). */
  AgendarColeta: { coletaId: number };
  /** Visita nova agendada pela equipe (ex.: entrega do kit). */
  NovaVisita: { doadoraId: number };
  RegistrarColeta: { coletaId: number };
};

export type PropsTela<Nome extends keyof Rotas> = NativeStackScreenProps<Rotas, Nome>;
