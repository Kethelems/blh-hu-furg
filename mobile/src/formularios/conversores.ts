/**
 * Máscaras e conversões entre o formato brasileiro da tela e o formato da API. A validação aqui
 * só dá resposta imediata; a que vale é a do backend.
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

/** "20/04/1995" para "1995-04-20"; data inexistente ou incompleta vira null. */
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

/** Data com hora (em UTC) para "dd/mm/aaaa" no fuso do aparelho. Cortar o texto daria o dia em UTC. */
export function momentoParaDataBr(iso: string): string {
  const data = new Date(iso);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/** A data "AAAA-MM-DD" é depois de hoje (em Rio Grande)? */
export function dataNoFuturo(iso: string): boolean {
  return iso > hojeIso(); // no formato AAAA-MM-DD, a ordem alfabética é a ordem das datas
}

/**
 * Data e hora atuais no fuso de Rio Grande, como no backend (hojeNoBlh), independente do fuso do
 * aparelho (o emulador Android vem em UTC).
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
    // Sem suporte a fuso horário: usa o relógio local.
    const doisDigitos = (n: number) => String(n).padStart(2, '0');
    return { dataIso: `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`, hora: agora.getHours() };
  }
}

/** Hoje, "AAAA-MM-DD", em Rio Grande. */
export const hojeIso = (agora = new Date()) => agoraNoBlh(agora).dataIso;

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "2026-10-17" para "Sex 17/10". */
export function dataCurta(iso: string): string {
  const [, mes, dia] = iso.split('-');
  return `${DIAS_CURTOS[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${dia}/${mes}`;
}

/** Próximos dias que caem nos dias da semana da rota (null = todos, menos domingo). */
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

/** "1,65" ou "1.65" para 1.65; vazio vira null; texto inválido vira NaN. */
export function numeroBrParaNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  return limpo === '' ? null : Number(limpo);
}

export const numeroParaTextoBr = (valor: number | null) => (valor === null ? '' : String(valor).replace('.', ','));

/** Campo em branco vira null. */
export const textoOuNulo = (texto: string) => (texto.trim() === '' ? null : texto.trim());

/** Mesmo cálculo do backend (cpf.validator.ts). */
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
