/**
 * "Hoje" no fuso do BLH (Rio Grande/RS), como data sem hora (meia-noite UTC daquele dia).
 *
 * O servidor trabalha em UTC, 3 horas à frente de Brasília. A partir das 21h, o "hoje" em UTC
 * já seria amanhã: uma data de amanhã passaria como "não está no futuro", e uma aprovação feita
 * à noite daria 1 dia a mais de validade aos exames.
 */
export function hojeNoBlh(agora = new Date()): Date {
  const [ano, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora).split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}
