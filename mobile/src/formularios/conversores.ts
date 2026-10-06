/**
 * Máscaras e conversões entre o que a pessoa digita (formato brasileiro) e o que a API espera.
 * Tela: "20/04/1995", "1,65", "529.982.247-25"  ↔  API: "1995-04-20", 1.65, "52998224725".
 *
 * A validação aqui é para dar resposta IMEDIATA a quem está digitando. A que vale de verdade
 * continua sendo a do backend (nunca confiar só no app).
 */

export const somenteDigitos = (texto: string) => texto.replace(/\D/g, '');

/** Aplica um molde tipo "000.000.000-00" aos dígitos digitados. */
function mascarar(texto: string, molde: string): string {
  const digitos = somenteDigitos(texto);
  let resultado = '';
  let i = 0;
  for (const caractere of molde) {
    if (i >= digitos.length) break;
    resultado += caractere === '0' ? digitos[i++] : caractere;
  }
  return resultado;
}

export const mascaraCpf = (t: string) => mascarar(t, '000.000.000-00');
export const mascaraCep = (t: string) => mascarar(t, '00000-000');
export const mascaraData = (t: string) => mascarar(t, '00/00/0000');
export const mascaraTelefone = (t: string) =>
  somenteDigitos(t).length > 10 ? mascarar(t, '(00) 00000-0000') : mascarar(t, '(00) 0000-0000');

/** "20/04/1995" → "1995-04-20". Data inexistente (31/02) ou incompleta → null. */
export function dataBrParaIso(texto: string): string | null {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!partes) return null;
  const [, dia, mes, ano] = partes;
  const iso = `${ano}-${mes}-${dia}`;
  const data = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === iso ? iso : null;
}

export function isoParaDataBr(iso: string | null): string {
  if (!iso) return '';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

/**
 * Momento com hora (ex.: data de envio de um documento, gravada em UTC) → "25/09/2026" no fuso do
 * aparelho. Cortar o texto ISO ("2026-09-26T00:30Z") daria a data de UTC: um envio às 21h30 de
 * Brasília apareceria como o dia seguinte.
 */
export function momentoParaDataBr(iso: string): string {
  const data = new Date(iso);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/**
 * A data "AAAA-MM-DD" é depois de hoje? "Hoje" é a data local do aparelho (Brasília), e não a de
 * UTC: depois das 21h, o dia em UTC já é amanhã, e uma data de amanhã passaria como válida.
 */
export function dataNoFuturo(iso: string): boolean {
  return iso > hojeIso(); // no formato AAAA-MM-DD, a ordem alfabética é a ordem das datas
}

/**
 * Data e hora "de agora" no fuso do BLH (Rio Grande/RS), o mesmo que o backend usa (hojeNoBlh).
 * Não depende do fuso configurado no aparelho: o emulador do Android, por exemplo, vem em UTC
 * (3 horas à frente), e às 16h de Brasília ele já diria "Boa noite".
 */
export function agoraNoBlh(agora = new Date()): { dataIso: string; hora: number } {
  try {
    const partes = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
        .formatToParts(agora)
        .map((p) => [p.type, p.value]),
    );
    return { dataIso: `${partes.year}-${partes.month}-${partes.day}`, hora: Number(partes.hour) };
  } catch {
    // Sem suporte a fuso horário no aparelho: usa o relógio local mesmo.
    const doisDigitos = (n: number) => String(n).padStart(2, '0');
    return { dataIso: `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`, hora: agora.getHours() };
  }
}

/** Hoje, "AAAA-MM-DD", no fuso do BLH (ver agoraNoBlh e dataNoFuturo). */
export const hojeIso = (agora = new Date()) => agoraNoBlh(agora).dataIso;

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "2026-10-17" → "Sex 17/10". Dia da semana calculado em UTC: a data não tem hora. */
export function dataCurta(iso: string): string {
  const [, mes, dia] = iso.split('-');
  return `${DIAS_CURTOS[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${dia}/${mes}`;
}

/**
 * Os próximos dias (a partir de hoje) que caem nos dias da semana permitidos pela rota.
 * dias = null (posto sem restrição): todos os dias, menos domingo.
 */
export function proximosDias(quantidade: number, dias: number[] | null, inicio = hojeIso()): string[] {
  const resultado: string[] = [];
  const data = new Date(`${inicio}T00:00:00Z`);
  while (resultado.length < quantidade) {
    const diaSemana = data.getUTCDay();
    if (dias ? dias.includes(diaSemana) : diaSemana !== 0) resultado.push(data.toISOString().slice(0, 10));
    data.setUTCDate(data.getUTCDate() + 1);
  }
  return resultado;
}

/** "1,65" ou "1.65" → 1.65. Vazio → null. Texto que não é número → NaN (para acusar erro). */
export function numeroBrParaNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  return limpo === '' ? null : Number(limpo);
}

export const numeroParaTextoBr = (valor: number | null) => (valor === null ? '' : String(valor).replace('.', ','));

/** "" → null (campo opcional em branco = "não informado" para a API). */
export const textoOuNulo = (texto: string) => (texto.trim() === '' ? null : texto.trim());

/** Mesmo cálculo de dígitos verificadores do backend (common/validators/cpf.validator.ts). */
export function cpfValido(texto: string): boolean {
  const cpf = somenteDigitos(texto);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const d = cpf.split('').map(Number);
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += d[i] * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === d[9] && digito(10) === d[10];
}

export const emailValido = (texto: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim());
