/**
 * Data de hoje no fuso de Rio Grande. O servidor usa UTC, 3 horas à frente: depois das 21h, o
 * "hoje" em UTC já seria o dia seguinte.
 */
export function hojeNoBlh(agora = new Date()): Date {
  const [ano, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora).split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}
