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
export const mascaraHora = (t: string) => mascarar(t, '00:00');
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

/** Momento ISO para "25/11 às 16:30" (horário do aparelho), por exemplo a validade do código de acesso. */
export function momentoParaDataHoraBr(iso: string): string {
  const data = new Date(iso);
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)} às ${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

/** A data "AAAA-MM-DD" é depois de hoje (em Rio Grande)? */
export function dataNoFuturo(iso: string): boolean {
  return iso > hojeIso(); // no formato AAAA-MM-DD, a ordem alfabética é a ordem das datas
}

/**
 * Data e hora atuais no fuso de Rio Grande, como no backend (hojeNoBlh), independente do fuso do
 * aparelho (o emulador Android vem em UTC).
 */
export function agoraNoBlh(agora = new Date()): { dataIso: string; hora: number; minuto: number } {
  try {
    const partes = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(agora)
        .map((p) => [p.type, p.value]),
    );
    return { dataIso: `${partes.year}-${partes.month}-${partes.day}`, hora: Number(partes.hour), minuto: Number(partes.minute) };
  } catch {
    // Sem suporte a fuso horário: usa o relógio local.
    const doisDigitos = (n: number) => String(n).padStart(2, '0');
    return { dataIso: `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`, hora: agora.getHours(), minuto: agora.getMinutes() };
  }
}

/**
 * Momento (data e hora) em texto curto, no fuso de Rio Grande: "hoje, 09:12", "ontem, 16:40" ou
 * "18/10, 09:12". Usado no chat e nas notificações.
 */
export function momentoCurto(iso: string, agora = new Date()): string {
  const { dataIso, hora, minuto } = agoraNoBlh(new Date(iso));
  const hoje = agoraNoBlh(agora).dataIso;
  const horario = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
  const dia = dataIso === hoje ? 'hoje' : dataIso === somarDias(hoje, -1) ? 'ontem' : diaMes(dataIso);
  return `${dia}, ${horario}`;
}

/** Hoje, "AAAA-MM-DD", em Rio Grande. */
export const hojeIso = (agora = new Date()) => agoraNoBlh(agora).dataIso;

export const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// As datas "AAAA-MM-DD" não têm hora: as contas usam UTC para não depender do fuso.
const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Data somada de n dias, "AAAA-MM-DD". */
export function somarDias(iso: string, n: number): string {
  const data = paraData(iso);
  data.setUTCDate(data.getUTCDate() + n);
  return data.toISOString().slice(0, 10);
}

/** Dia da semana: 0 = domingo. */
export const diaDaSemana = (iso: string) => paraData(iso).getUTCDay();

/** "Sex" */
export const diaDaSemanaCurto = (iso: string) => DIAS_SEMANA[diaDaSemana(iso)].slice(0, 3);

/** "17/10" */
export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "Sex 17/10" */
export const dataCurta = (iso: string) => `${diaDaSemanaCurto(iso)} ${diaMes(iso)}`;

/** "Terça-feira, 6 de outubro" */
export const dataPorExtenso = (iso: string) => `${DIAS_SEMANA[diaDaSemana(iso)]}, ${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`;

/** Próximos dias que caem nos dias da semana da rota (null = todos, menos domingo). */
/** Hora em que cada período termina, igual ao backend: manhã até 12h, tarde até 17h. */
const FIM_DO_PERIODO = { manha: 12, tarde: 17 } as const;

/**
 * Primeiro dia que dá para agendar: hoje, se o período ainda não acabou; senão, amanhã.
 * Sem período definido (posto), hoje vale até o fim da tarde.
 */
export function primeiroDiaParaAgendar(periodo: 'manha' | 'tarde' | null, agora = new Date()): string {
  const { dataIso: hoje, hora } = agoraNoBlh(agora); // hora de Rio Grande, como no backend
  return hora >= FIM_DO_PERIODO[periodo ?? 'tarde'] ? somarDias(hoje, 1) : hoje;
}

export function proximosDias(quantidade: number, dias: number[] | null, inicio = hojeIso()): string[] {
  const resultado: string[] = [];
  for (let iso = inicio; resultado.length < quantidade; iso = somarDias(iso, 1)) {
    const semana = diaDaSemana(iso);
    if (dias ? dias.includes(semana) : semana !== 0) resultado.push(iso);
  }
  return resultado;
}

/** "1,65" ou "1.65" para 1.65; vazio vira null; texto inválido vira NaN. */
export function numeroBrParaNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  return limpo === '' ? null : Number(limpo);
}

export const numeroParaTextoBr = (valor: number | null) => (valor === null ? '' : String(valor).replace('.', ','));

/** Volume em ml no formato brasileiro ("150,5 ml"); null continua null. */
export const volumeMl = (valor: number | null) => (valor === null ? null : `${numeroParaTextoBr(valor)} ml`);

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

/**
 * Volume para leitura: abaixo de 1 litro em ml ("50 ml"), a partir dele em litros com uma casa
 * (62400 → "62,4 L"). Arredondar 50 ml para "0,1 L" esconderia a diferença entre volumes pequenos.
 */
export const litros = (ml: number) => (ml < 1000 ? `${numeroParaTextoBr(Math.round(ml * 10) / 10)} ml` : `${numeroParaTextoBr(Math.round(ml / 100) / 10)} L`);

/** Nome do mês de "AAAA-MM": "2026-10" → "outubro". */
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1];
