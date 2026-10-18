import { Prisma } from '@prisma/client';

/**
 * Conversão entre o banco e a API, usada por vários módulos: datas viram "AAAA-MM-DD" e decimais
 * viram número (no JSON, o Decimal do Prisma viraria texto).
 */

export const dataParaApi = (data: Date | null): string | null => (data ? data.toISOString().slice(0, 10) : null);
export const decimalParaApi = (valor: Prisma.Decimal | number | null): number | null => (valor === null ? null : Number(valor));

/** "2026-03-10" para Date (meia-noite UTC). undefined continua undefined (não alterar). */
export function dataParaBanco(valor: string | null | undefined): Date | null | undefined {
  if (valor === undefined || valor === null) return valor;
  return new Date(`${valor}T00:00:00Z`);
}
