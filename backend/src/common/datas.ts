import { Periodo } from '@prisma/client';

/**
 * Data de hoje no fuso de Rio Grande. O servidor usa UTC, 3 horas à frente: depois das 21h, o
 * "hoje" em UTC já seria o dia seguinte.
 */
export function hojeNoBlh(agora = new Date()): Date {
  const [ano, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora).split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

const DIAS_DA_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const NOME_PERIODO: Record<Periodo, string> = { manha: 'de manhã', tarde: 'à tarde' };

/** Ex.: "17/10". As datas de agendamento ficam à meia-noite UTC, por isso os métodos UTC. */
export const diaMes = (data: Date) => `${String(data.getUTCDate()).padStart(2, '0')}/${String(data.getUTCMonth() + 1).padStart(2, '0')}`;

/** Ex.: "sexta-feira, 17/10, de manhã". Sem período, só o dia. */
export const quando = (data: Date, periodo: Periodo | null) =>
  [DIAS_DA_SEMANA[data.getUTCDay()], diaMes(data), periodo && NOME_PERIODO[periodo]].filter(Boolean).join(', ');

/** Soma dias a uma data (sem mexer na original). */
export function somarDias(data: Date, dias: number): Date {
  const nova = new Date(data);
  nova.setUTCDate(nova.getUTCDate() + dias);
  return nova;
}

/**
 * Instante em que começa o dia de hoje em Rio Grande (meia-noite local = 03:00 UTC). O Brasil não
 * tem mais horário de verão desde 2019, então a diferença é sempre de 3 horas.
 */
export function inicioDoDiaNoBlh(agora = new Date()): Date {
  return new Date(hojeNoBlh(agora).getTime() + 3 * 60 * 60 * 1000);
}

/**
 * Filtro de um período em dias de Rio Grande para colunas de data e hora (timestamptz): da
 * meia-noite de "inicio" até a meia-noite do dia seguinte a "fim" (AAAA-MM-DD).
 */
export function intervaloDeDiasNoBlh(inicio: string, fim = inicio): { gte: Date; lt: Date } {
  const diaSeguinte = somarDias(new Date(`${fim}T00:00:00Z`), 1).toISOString().slice(0, 10);
  return { gte: new Date(`${inicio}T00:00:00-03:00`), lt: new Date(`${diaSeguinte}T00:00:00-03:00`) };
}

/** Hora em que cada período termina (manhã até 12h; tarde até 17h, fim da janela 13h30–17h da rota). */
export const FIM_DO_PERIODO: Record<Periodo, number> = { manha: 12, tarde: 17 };

/** O período de hoje já acabou, na hora de Rio Grande? */
export function periodoDeHojeJaPassou(periodo: Periodo, agora = new Date()): boolean {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(agora));
  return hora >= FIM_DO_PERIODO[periodo];
}
