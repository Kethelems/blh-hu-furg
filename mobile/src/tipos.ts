/**
 * Tipos que espelham as respostas da API e as opções fechadas da ficha.
 * As listas de opções são as mesmas do backend (backend/src/doadoras/dto/opcoes.ts) e do
 * protótipo: se divergirem, o formulário ofereceria uma opção que a API recusa.
 */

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

/** Item da listagem de doadoras da equipe (versão resumida). */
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

// Opções da ficha (valor gravado = texto exibido, como no protótipo).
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

// Opções com rótulo diferente do valor gravado (enums do banco).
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
  nao_apta: 'Pendências nos exames',
};
export const TEXTO_CADASTRO: Record<StatusCadastro, string> = { ativo: 'Ativo', arquivado: 'Inativo' };
