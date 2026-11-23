import { LocalColeta, Periodo } from '@prisma/client';

/**
 * RN01: roteirização das coletas por bairro, dia da semana e período.
 * Fica separada do Service, sem acesso ao banco, para poder ser testada caso a caso (rotas.spec.ts).
 */

// Dias da semana como o getUTCDay numera (0 = domingo).
export const SEGUNDA = 1;
export const QUARTA = 3;
export const SEXTA = 5;

// Rota de sexta de manhã: bairros e distritos no caminho de Rio Grande a Pelotas (decisão da autora
// em 2026-11-11). Os nomes são os da lista de bairros do app (mobile/src/bairrosRioGrande.ts);
// "Torotama" sozinho também vale, para quem digitar em "Meu bairro não está na lista".
export const BAIRROS_ROTA_SEXTA_MANHA = [
  'Quinta',
  'Povo Novo',
  'Ilha da Torotama',
  'Torotama',
  'Capão Seco',
  'Barra Falsa',
  'Ilha dos Marinheiros',
];

// Postos de entrega. No banco fica a chave; o nome vem daqui.
export const POSTOS = {
  blh_hu_furg: 'BLH HU-FURG (Rio Grande)',
  he_ufpel: 'Hospital Escola UFPel (Pelotas)',
  hu_ucpel: 'Hospital da UCPel (Pelotas)',
  hidroviaria: 'Hidroviária de Rio Grande (doadoras de São José do Norte)',
} as const;
export type Posto = keyof typeof POSTOS;
export const CHAVES_POSTOS = Object.keys(POSTOS) as Posto[];

// Coleta em casa só em Rio Grande; Pelotas e São José do Norte entregam num posto.
export const CIDADE_COLETA_DOMICILIAR = 'Rio Grande/RS';
/**
 * Cidades atendidas pelo BLH (decisão da autora em 2026-11-23): Rio Grande (coleta em casa),
 * Pelotas (postos de coleta) e São José do Norte (hidroviária de Rio Grande). A mesma lista do app.
 */
export const CIDADES_ATENDIDAS = [CIDADE_COLETA_DOMICILIAR, 'Pelotas/RS', 'São José do Norte/RS'] as const;

export interface RegraRota {
  /** Dias da semana permitidos; null = qualquer dia. */
  dias: number[] | null;
  /** Período obrigatório; null = qualquer um. */
  periodo: Periodo | null;
  /** Texto exibido no app. */
  descricao: string;
}

/** O bairro é digitado à mão: ignora maiúsculas, acentos e espaços extras. */
export function normalizarBairro(bairro: string): string {
  return bairro
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove os acentos
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const BAIRROS_SEXTA = new Set(BAIRROS_ROTA_SEXTA_MANHA.map(normalizarBairro));

/** Dias e período em que a coleta pode ser agendada, conforme o local e o bairro. */
export function regraDaRota(coleta: { localColeta: LocalColeta; postoSelecionado: string | null; bairro: string | null }): RegraRota {
  if (coleta.localColeta === 'posto') {
    if (coleta.postoSelecionado === 'hidroviaria') {
      return { dias: [SEXTA], periodo: 'tarde', descricao: 'Sexta-feira à tarde (travessia para São José do Norte)' };
    }
    // HE-UFPel e UCPel recebem todos os dias; no BLH, o horário é combinado com a equipe.
    return { dias: null, periodo: null, descricao: 'Qualquer dia (entrega no posto)' };
  }

  if (coleta.bairro && BAIRROS_SEXTA.has(normalizarBairro(coleta.bairro))) {
    return { dias: [SEXTA], periodo: 'manha', descricao: 'Sexta-feira de manhã (rota do caminho para Pelotas)' };
  }
  return { dias: [SEGUNDA, QUARTA], periodo: 'tarde', descricao: 'Segunda ou quarta-feira à tarde (rota de Rio Grande)' };
}

/** Devolve a mensagem de erro (422) se a data e o período estiverem fora da rota, ou null. */
export function violacaoRn01(regra: RegraRota, data: Date, periodo: Periodo): string | null {
  const diaOk = regra.dias === null || regra.dias.includes(data.getUTCDay());
  const periodoOk = regra.periodo === null || regra.periodo === periodo;
  if (diaOk && periodoOk) return null;
  return `Data fora da rota desta doadora: esta coleta só pode ser agendada para ${primeiraMinuscula(regra.descricao)}.`;
}

const primeiraMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);
