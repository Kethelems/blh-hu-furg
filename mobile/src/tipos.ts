/** Tipos das respostas da API e opções da ficha (as mesmas do backend, em opcoes.ts). */

export type Perfil = 'doadora' | 'equipe';
export type StatusCadastro = 'ativo' | 'arquivado';
export type StatusAptidao = 'apta' | 'nao_apta' | 'pendente';
export type ResultadoExame = 'negativo' | 'positivo' | 'nao_informado';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  perfil: Perfil;
  doadora: { cpf: string; matricula: string | null; statusCadastro: StatusCadastro; statusAptidao: StatusAptidao } | null;
}

export interface Doadora {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  cpf: string;
  matricula: string | null;
  dataNascimento: string;
  nomeMae: string | null;
  prontuario: string | null;
  cns: string | null;
  corRaca: string | null;
  estadoCivil: string | null;
  escolaridade: string | null;
  profissao: string | null;
  naturalidade: string | null;
  cep: string | null;
  endereco: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  pontoReferencia: string | null;
  rendaFamiliar: string | null;
  aguaEncanada: boolean;
  redeEsgoto: boolean;
  possuiFreezer: boolean;
  energiaEletrica: boolean;
  distanciaKmBlh: number | null;
  jaDoouAntes: boolean | null;
  dataDoacaoAnterior: string | null;
  dataValidadeExames: string | null;
  statusAptidao: StatusAptidao;
  statusCadastro: StatusCadastro;
  /** Dia em que ela começou a encher o frasco atual (o leite vale 15 dias). null = não informado. */
  dataInicioFrasco: string | null;
  /** Equipe liberou kit e coleta com os exames a atualizar (aptidão pendente). */
  coletaComExamesAAtualizar: boolean;
  /** Conta criada pelo Google: entra pelo Google, sem senha nem código de acesso. */
  contaGoogle: boolean;
  /** Até quando vale o código de acesso gerado pela equipe (null = nenhum em aberto). */
  codigoAcessoValidoAte: string | null;
  /** Dias e período permitidos em cada local (RN01), calculados pelo backend. domiciliar = null: não recebe em casa. */
  rotasDeColeta: { domiciliar: RegraRota | null; postos: Record<Posto, RegraRota> };
}

/** Regra da rota (RN01): dias permitidos (null = qualquer dia), período obrigatório e texto. */
export interface RegraRota {
  dias: number[] | null;
  periodo: Periodo | null;
  descricao: string;
}

export interface HistoricoSaude {
  tipoParto: 'vaginal' | 'cesarea' | 'domiciliar' | null;
  dataParto: string | null;
  localPreNatal: string | null;
  numeroConsultasPreNatal: number | null;
  redePreNatal: string | null;
  idadeGestacionalParto: string | null;
  altura: number | null;
  pesoGestacionalInicial: number | null;
  pesoGestacionalFinal: number | null;
  tabagismo: boolean | null;
  etilismo: boolean | null;
  drogasIlicitas: boolean | null;
  medicacaoUso: boolean | null;
  transfusaoSanguinea: boolean | null;
  intercorrenciasGestacao: boolean | null;
  exameHiv: ResultadoExame | null;
  exameSifilis: ResultadoExame | null;
  exameHbsag: ResultadoExame | null;
  exameHtlv: ResultadoExame | null;
  hemoglobina: number | null;
  hematocrito: number | null;
  testeRapidoCo: ResultadoExame | null;
  ftaAbs: ResultadoExame | null;
  motivoBusca: 'doacao' | 'ordenha' | 'orientacao' | 'estimulo' | 'complicacao' | 'ignorado' | null;
  declaraLeiteExcedente: boolean | null;
}

export interface Lactente {
  id: number;
  nome: string | null;
  dataNascimento: string | null;
  sexo: 'feminino' | 'masculino' | null;
  idadeGestacional: string | null;
  pesoNascer: number | null;
  comprimento: number | null;
  amamentacaoMaterna: boolean | null;
  cns: string | null;
  po: string | null;
}

export type TipoDocumento = 'carteira_gestante' | 'exame_laboratorial' | 'outro';

export interface Documento {
  id: number;
  doadoraId: number;
  tipoDocumento: TipoDocumento;
  dataEnvio: string;
  statusAnalise: 'pendente' | 'analisado';
}

/** Doadora na lista da equipe. */
export interface DoadoraResumo {
  id: number;
  nome: string;
  cpf: string;
  matricula: string | null;
  bairro: string | null;
  cidade: string | null;
  distanciaKmBlh: number | null;
  statusAptidao: StatusAptidao;
  statusCadastro: StatusCadastro;
  /** Já recebeu o kit de coleta. */
  kitEntregue: boolean;
}

export const TIPOS_DOCUMENTO = [
  { valor: 'carteira_gestante', rotulo: 'Carteira de gestante' },
  { valor: 'exame_laboratorial', rotulo: 'Exames laboratoriais' },
  { valor: 'outro', rotulo: 'Outro documento' },
] as const;
export const NOME_TIPO_DOCUMENTO: Record<TipoDocumento, string> = {
  carteira_gestante: 'Carteira de gestante',
  exame_laboratorial: 'Exames laboratoriais',
  outro: 'Outro documento',
};

// Opções da ficha (o valor gravado é o próprio texto).
export const CORES_RACA = ['Branca', 'Preta', 'Parda', 'Amarela', 'Indígena'];
export const ESTADOS_CIVIS = ['Solteira', 'Casada/União estável', 'Divorciada', 'Viúva'];
export const ESCOLARIDADES = ['Fundamental', 'Médio', 'Superior', 'Pós-graduação'];
export const RENDAS_FAMILIARES = [
  'Até 1 salário mínimo',
  'De 1 a 3 salários mínimos',
  'Mais de 3 salários mínimos',
  'Não sabe / não quer informar',
];
export const CIDADES = ['Rio Grande/RS', 'Pelotas/RS', 'São José do Norte/RS'];

// Opções com rótulo diferente do valor (enums do banco).
export const TIPOS_PARTO = [
  { valor: 'vaginal', rotulo: 'Vaginal' },
  { valor: 'cesarea', rotulo: 'Cesárea' },
  { valor: 'domiciliar', rotulo: 'Domiciliar' },
] as const;
export const RESULTADOS_EXAME = [
  { valor: 'negativo', rotulo: 'Negativo' },
  { valor: 'positivo', rotulo: 'Positivo' },
  { valor: 'nao_informado', rotulo: 'Não informado' },
] as const;
export const MOTIVOS_BUSCA = [
  { valor: 'doacao', rotulo: 'Doação' },
  { valor: 'ordenha', rotulo: 'Ordenha' },
  { valor: 'orientacao', rotulo: 'Orientação' },
  { valor: 'estimulo', rotulo: 'Estímulo' },
  { valor: 'complicacao', rotulo: 'Complicação' },
  { valor: 'ignorado', rotulo: 'Ignorado' },
] as const;
export const SEXOS = [
  { valor: 'feminino', rotulo: 'Feminino' },
  { valor: 'masculino', rotulo: 'Masculino' },
] as const;

export const TEXTO_APTIDAO: Record<StatusAptidao, string> = {
  pendente: 'Em análise',
  apta: 'Apta para doar',
  nao_apta: 'Não apta',
};
export const TEXTO_CADASTRO: Record<StatusCadastro, string> = { ativo: 'Ativo', arquivado: 'Inativo' };

// -----------------------------------------------------------------------------
// Coletas
// -----------------------------------------------------------------------------

export type TipoColeta = 'coleta_leite' | 'entrega_kit';
export type StatusColeta = 'solicitada' | 'agendada' | 'realizada' | 'cancelada';
export type LocalColeta = 'domiciliar' | 'posto';
export type Periodo = 'manha' | 'tarde';
export type Posto = 'blh_hu_furg' | 'he_ufpel' | 'hu_ucpel' | 'hidroviaria';
export type ResultadoLab = 'aguardando' | 'aproveitado' | 'descartado';

export interface RegistroColeta {
  id: number;
  dataRealizada: string | null;
  dataPrimeiraColeta: string | null;
  volumeMl: number | null;
  numeroFrasco: string | null;
  tipoFrasco: 'vidro_nescafe' | 'pote_maionese' | 'saco' | null;
  freezer: 'freezer1' | null;
  gaveta: 'gaveta1' | 'gaveta2' | 'gaveta3' | 'gaveta4' | null;
  numeroCaixa: string | null;
  statusConformidade: 'conforme' | 'descartado' | null;
  volumeDescartadoMl: number | null;
  dataPasteurizacao: string | null;
  resultadoLaboratorio: ResultadoLab | null;
  /** Leite de doadora com exames a atualizar: não pode ser aproveitado até ela ficar apta. */
  aguardandoExames: boolean;
  observacoes: string | null;
}

export interface Coleta {
  id: number;
  doadora: { id: number; nome: string; matricula: string | null };
  tipo: TipoColeta;
  statusColeta: StatusColeta;
  localColeta: LocalColeta;
  postoSelecionado: Posto | null;
  nomePosto: string | null;
  endereco: string | null;
  bairro: string | null;
  quantidadeFrascos: number | null;
  dataAgendada: string | null;
  periodo: Periodo | null;
  observacoes: string | null;
  /** A doadora tocou em "Posso nesse dia" para a data marcada (opcional). */
  confirmadaPelaDoadora: boolean;
  /** Agendada fora da rota pela equipe (feriado, ponto facultativo...): o motivo. null = dentro da rota. */
  motivoForaDaRota: string | null;
  /** A doadora tocou em "Não posso nesse dia" e a visita espera novo agendamento. */
  pediuOutraData: boolean;
  criadoEm: string;
  /** Regra da rota (RN01), calculada pelo backend. */
  rota: RegraRota;
  /** Coleta em aberto de doadora que deixou de estar apta ou foi arquivada (só sinaliza, não bloqueia). */
  alertaDoadora: AlertaDoadora | null;
  registro: RegistroColeta | null;
}

export type AlertaDoadora = 'arquivada' | 'pendente' | 'exames_a_atualizar' | 'nao_apta';
export const TEXTO_ALERTA_DOADORA: Record<AlertaDoadora, string> = {
  arquivada: 'Cadastro da doadora arquivado',
  pendente: 'Doadora com aptidão pendente (exames vencidos ou em análise)',
  exames_a_atualizar: 'Coleta liberada com exames a atualizar: o leite espera os exames para ser aproveitado',
  nao_apta: 'Doadora marcada como não apta',
};

export const NOME_TIPO_COLETA: Record<TipoColeta, string> = { coleta_leite: 'Coleta de leite', entrega_kit: 'Entrega de kit' };
export const NOME_STATUS_COLETA: Record<StatusColeta, string> = {
  solicitada: 'Aguardando agendamento',
  agendada: 'Agendada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
};
export const NOME_PERIODO: Record<Periodo, string> = { manha: 'Manhã', tarde: 'Tarde' };

// Opções dos formulários de coleta.
export const PERIODOS = (['manha', 'tarde'] as const).map((valor) => ({ valor, rotulo: NOME_PERIODO[valor] }));
export const TIPOS_COLETA = (['entrega_kit', 'coleta_leite'] as const).map((valor) => ({ valor, rotulo: NOME_TIPO_COLETA[valor] }));
export const LOCAIS_COLETA = [
  { valor: 'domiciliar', rotulo: 'Em casa' },
  { valor: 'posto', rotulo: 'No posto' },
] as const;
/** Máximo de frascos por coleta (o mesmo limite do backend). */
export const MAXIMO_FRASCOS = 12;
export const NOME_RESULTADO_LAB: Record<ResultadoLab, string> = {
  aguardando: 'Aguardando laboratório',
  aproveitado: 'Aproveitado',
  descartado: 'Descartado',
};

/** Postos de entrega (mesmas chaves do backend), com os horários do protótipo. */
export const POSTOS: { valor: Posto; rotulo: string; endereco: string; dias: string; horario: string | null; observacao: string }[] = [
  { valor: 'blh_hu_furg', rotulo: 'BLH HU-FURG', endereco: 'Rua Visconde de Paranaguá, 102, Centro, Rio Grande', dias: 'Combine o dia com a equipe', horario: null, observacao: 'Entrega direta no Banco de Leite.' },
  { valor: 'he_ufpel', rotulo: 'Hospital Escola UFPel', endereco: 'Rua Professor Dr. Araújo, 358, Centro, Pelotas', dias: 'Todos os dias', horario: '7h às 23h55', observacao: 'Na recepção do hospital. Não precisa agendar horário.' },
  { valor: 'hu_ucpel', rotulo: 'Hospital da UCPel', endereco: 'Rua Marechal Deodoro, 1123, Centro, Pelotas', dias: 'Todos os dias', horario: '7h às 23h55', observacao: 'Na recepção do hospital. Não precisa agendar horário.' },
  { valor: 'hidroviaria', rotulo: 'Hidroviária (São José do Norte)', endereco: 'Hidroviária, Rua Riachuelo, Rio Grande', dias: 'Sextas-feiras', horario: '14h30 às 14h55', observacao: 'Horário fixo: a equipe fica lá só nessa janela.' },
];

// Opções do registro da coleta (UC12).
export const TIPOS_FRASCO = [
  { valor: 'vidro_nescafe', rotulo: 'Vidro Nescafé' },
  { valor: 'pote_maionese', rotulo: 'Pote Maionese' },
  { valor: 'saco', rotulo: 'Saco' },
] as const;
export const FREEZERS = [{ valor: 'freezer1', rotulo: 'Freezer 1' }] as const;
export const GAVETAS = [
  { valor: 'gaveta1', rotulo: 'Gaveta 1' },
  { valor: 'gaveta2', rotulo: 'Gaveta 2' },
  { valor: 'gaveta3', rotulo: 'Gaveta 3' },
  { valor: 'gaveta4', rotulo: 'Gaveta 4' },
] as const;
export const CONFORMIDADES = [
  { valor: 'conforme', rotulo: 'Conforme' },
  { valor: 'descartado', rotulo: 'Descartado' },
] as const;
/** Rótulo de uma opção pelo valor gravado. */
export const rotuloDe = (opcoes: readonly { valor: string; rotulo: string }[], valor: string | null) => opcoes.find((o) => o.valor === valor)?.rotulo ?? null;

// --- Comunicação (UC05, UC06, UC13, UC16) ---

export type TipoNotificacao =
  | 'confirmacao'
  | 'cancelamento'
  | 'lembrete_vespera'
  | 'lembrete_dia'
  | 'agradecimento'
  | 'nova_mensagem'
  | 'cadastro_aprovado'
  | 'kit_entregue'
  | 'resultado_laboratorio'
  | 'exames_vencendo'
  | 'exames_vencidos'
  | 'validade_leite'
  | 'manual';

export interface Notificacao {
  id: number;
  tipo: TipoNotificacao;
  mensagem: string;
  lida: boolean;
  dataEnvio: string;
  enviadaPelaEquipe: boolean;
}

export interface MensagemChat {
  id: number;
  remetente: 'doadora' | 'equipe';
  conteudo: string;
  lida: boolean;
  dataEnvio: string;
}

/** Linha da caixa de entrada da equipe. */
export interface Conversa {
  doadoraId: number;
  nome: string;
  matricula: string | null;
  ultimaMensagem: MensagemChat;
  naoLidas: number;
}

export interface ModeloMensagem {
  id: string;
  titulo: string;
  texto: string;
}

export interface SecaoOrientacao {
  id: string;
  titulo: string;
  resumo: string;
  /** Números para memorizar (ex.: "15 dias" no congelador). */
  destaques: { valor: string; texto: string }[];
  itens: { texto: string; icone: string }[];
  fonte: string;
}

// --- Indicadores (UC14) e meta (UC19, UC23). Volumes em ml. ---

export interface IndicadoresColetas {
  dataInicio: string;
  dataFim: string;
  atendimentos: number;
  coletasLeite: number;
  entregasKit: number;
  volumeColetadoMl: number;
  descartadoColetaMl: number;
  descartadoLaboratorioMl: number;
  descartadoTotalMl: number;
  percentualDescartado: number;
  laboratorio: { aguardando: number; aproveitados: number; descartados: number };
  porDia: { data: string; volumeMl: number }[];
  /** bairro null = entrega em posto. */
  porBairro: { bairro: string | null; atendimentos: number; volumeMl: number }[];
}

export interface ResumoIndicadores {
  mes: string;
  doadorasAtivas: number;
  atendimentos: number;
  volumeColetadoMl: number;
  descartadoTotalMl: number;
  percentualDescartado: number;
  meta: { litros: number | null; percentualAtingido: number | null };
}

export interface MetaAtual {
  mes: string;
  litrosMeta: number | null;
  litrosCaptados: number;
  percentualAtingido: number | null;
}

// --- Relatório da rota (UC18) ---

export interface CaixaTermica {
  numero: number | null;
  temperaturaSaida: number | null;
  temperaturaChegada: number | null;
}

export interface RelatorioRota {
  id: number;
  data: string;
  placaVeiculo: string | null;
  profissional1: string | null;
  profissional2: string | null;
  kmInicial: number | null;
  kmFinal: number | null;
  kmRodados: number | null;
  horaSaida: string | null;
  horaRetorno: string | null;
  temperaturaSaidaVeiculo: number | null;
  temperaturaChegadaVeiculo: number | null;
  totalVisitasEfetuadas: number | null;
  volumeTotalLeiteMl: number | null;
  observacoes: string | null;
  caixasTermicas: CaixaTermica[];
}
