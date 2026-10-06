import { LocalColeta, Periodo } from '@prisma/client';

/**
 * RN01 — roteirização das coletas: bairro + dia da semana + período (UC10, Seção 1 do TCC).
 *
 * Fica separada do Service, sem banco e sem NestJS: é uma regra pura (entra a coleta, sai a
 * regra da rota), testada caso a caso em rotas.spec.ts. A API também devolve a regra junto
 * com cada coleta, para a tela de agendar mostrar os dias permitidos sem repetir a regra no app.
 */

/** Dias da semana como o JavaScript numera (getUTCDay): 0 = domingo ... 6 = sábado. */
export const SEGUNDA = 1;
export const QUARTA = 3;
export const SEXTA = 5;

/**
 * Bairros da rota de sexta de manhã (rumo a Pelotas). O TCC diz "Quinta, Povo Novo e
 * adjacências": as adjacências ainda serão confirmadas com o BLH. Para incluir um bairro, basta
 * acrescentá-lo aqui.
 */
export const BAIRROS_ROTA_SEXTA_MANHA = ['Quinta', 'Povo Novo'];

/**
 * Postos onde a doadora pode entregar o leite (TCC, classe Coleta). No banco, posto_selecionado
 * é texto: gravamos a chave, e o nome para exibir vem daqui.
 */
export const POSTOS = {
  blh_hu_furg: 'BLH HU-FURG (Rio Grande)',
  he_ufpel: 'Hospital Escola UFPel (Pelotas)',
  hu_ucpel: 'Hospital da UCPel (Pelotas)',
  hidroviaria: 'Hidroviária de Rio Grande (doadoras de São José do Norte)',
} as const;
export type Posto = keyof typeof POSTOS;
export const CHAVES_POSTOS = Object.keys(POSTOS) as Posto[];

/** Só Rio Grande tem coleta domiciliar; Pelotas e São José do Norte entregam num posto. */
export const CIDADE_COLETA_DOMICILIAR = 'Rio Grande/RS';

export interface RegraRota {
  /** Dias da semana permitidos; null = qualquer dia. */
  dias: number[] | null;
  /** Período obrigatório; null = qualquer um. */
  periodo: Periodo | null;
  /** Texto para a equipe e para a doadora. */
  descricao: string;
}

/** "Povo  Novo", "povo novo" e "Povo Novo " são o mesmo bairro (o bairro é digitado à mão). */
export function normalizarBairro(bairro: string): string {
  return bairro
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira os acentos
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const BAIRROS_SEXTA = new Set(BAIRROS_ROTA_SEXTA_MANHA.map(normalizarBairro));

/** Qual rota atende esta coleta e, portanto, em que dias/período ela pode ser agendada. */
export function regraDaRota(coleta: { localColeta: LocalColeta; postoSelecionado: string | null; bairro: string | null }): RegraRota {
  if (coleta.localColeta === 'posto') {
    if (coleta.postoSelecionado === 'hidroviaria') {
      return { dias: [SEXTA], periodo: 'tarde', descricao: 'Sexta-feira à tarde (travessia para São José do Norte)' };
    }
    // HE-UFPel e UCPel recebem todos os dias; no BLH, o horário é combinado com a equipe.
    return { dias: null, periodo: null, descricao: 'Qualquer dia (entrega no posto)' };
  }

  if (coleta.bairro && BAIRROS_SEXTA.has(normalizarBairro(coleta.bairro))) {
    return { dias: [SEXTA], periodo: 'manha', descricao: 'Sexta-feira de manhã (rota da Quinta e Povo Novo)' };
  }
  return { dias: [SEGUNDA, QUARTA], periodo: 'tarde', descricao: 'Segunda ou quarta-feira à tarde (rota de Rio Grande)' };
}

/**
 * Confere a data e o período escolhidos contra a rota. Devolve a explicação da violação
 * (vira o 422) ou null se estiver dentro da RN01.
 */
export function violacaoRn01(regra: RegraRota, data: Date, periodo: Periodo): string | null {
  const diaOk = regra.dias === null || regra.dias.includes(data.getUTCDay());
  const periodoOk = regra.periodo === null || regra.periodo === periodo;
  if (diaOk && periodoOk) return null;
  return `Data fora da rota desta doadora: esta coleta só pode ser agendada para ${primeiraMinuscula(regra.descricao)}.`;
}

const primeiraMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);
