import { Prisma } from '@prisma/client';

/**
 * Conversão entre o banco e a API: datas viram "AAAA-MM-DD" e decimais viram número (no JSON
 * o Decimal do Prisma viraria texto). Os selects listam campo a campo o que sai do banco, então
 * o histórico de saúde nunca vem junto com o cadastro.
 */

export const dataParaApi = (data: Date | null): string | null => (data ? data.toISOString().slice(0, 10) : null);
export const decimalParaApi = (valor: Prisma.Decimal | number | null): number | null => (valor === null ? null : Number(valor));

/** "2026-03-10" para Date (meia-noite UTC). undefined continua undefined (não alterar). */
export function dataParaBanco(valor: string | null | undefined): Date | null | undefined {
  if (valor === undefined || valor === null) return valor;
  return new Date(`${valor}T00:00:00Z`);
}

// ---------------------------------------------------------------------------
// Doadora (sem dados de saúde)
// ---------------------------------------------------------------------------

export const selecaoDoadora = {
  id: true,
  cpf: true,
  matricula: true,
  nomeMae: true,
  prontuario: true,
  cns: true,
  corRaca: true,
  estadoCivil: true,
  escolaridade: true,
  profissao: true,
  naturalidade: true,
  dataNascimento: true,
  cep: true,
  endereco: true,
  complemento: true,
  bairro: true,
  cidade: true,
  pontoReferencia: true,
  rendaFamiliar: true,
  aguaEncanada: true,
  redeEsgoto: true,
  possuiFreezer: true,
  energiaEletrica: true,
  distanciaKmBlh: true,
  jaDoouAntes: true,
  dataDoacaoAnterior: true,
  dataValidadeExames: true,
  statusAptidao: true,
  statusCadastro: true,
  usuario: { select: { nome: true, email: true, telefone: true } },
} satisfies Prisma.DoadoraSelect;

type DoadoraDoBanco = Prisma.DoadoraGetPayload<{ select: typeof selecaoDoadora }>;

export function doadoraParaApi(d: DoadoraDoBanco) {
  const { usuario, dataNascimento, dataDoacaoAnterior, dataValidadeExames, distanciaKmBlh, ...resto } = d;
  return {
    ...resto,
    nome: usuario.nome,
    email: usuario.email,
    telefone: usuario.telefone,
    dataNascimento: dataParaApi(dataNascimento),
    dataDoacaoAnterior: dataParaApi(dataDoacaoAnterior),
    dataValidadeExames: dataParaApi(dataValidadeExames),
    distanciaKmBlh: decimalParaApi(distanciaKmBlh),
  };
}
export type DoadoraApi = ReturnType<typeof doadoraParaApi>;

/** Resumo para a lista da equipe. */
export const selecaoResumo = {
  id: true,
  cpf: true,
  matricula: true,
  bairro: true,
  cidade: true,
  distanciaKmBlh: true,
  statusAptidao: true,
  statusCadastro: true,
  usuario: { select: { nome: true } },
  // Só para saber se o kit foi entregue.
  coletas: { where: { tipo: 'entrega_kit', statusColeta: 'realizada' }, select: { id: true }, take: 1 },
} satisfies Prisma.DoadoraSelect;

export function resumoParaApi(d: Prisma.DoadoraGetPayload<{ select: typeof selecaoResumo }>) {
  const { usuario, distanciaKmBlh, coletas, ...resto } = d;
  return { ...resto, nome: usuario.nome, distanciaKmBlh: decimalParaApi(distanciaKmBlh), kitEntregue: coletas.length > 0 };
}

// ---------------------------------------------------------------------------
// Histórico de saúde e lactente
// ---------------------------------------------------------------------------

export function historicoParaApi(h: Prisma.HistoricoSaudeGetPayload<object>) {
  const { id: _id, doadoraId: _doadoraId, dataParto, altura, pesoGestacionalInicial, pesoGestacionalFinal, hemoglobina, hematocrito, ...resto } = h;
  return {
    ...resto,
    dataParto: dataParaApi(dataParto),
    altura: decimalParaApi(altura),
    pesoGestacionalInicial: decimalParaApi(pesoGestacionalInicial),
    pesoGestacionalFinal: decimalParaApi(pesoGestacionalFinal),
    hemoglobina: decimalParaApi(hemoglobina),
    hematocrito: decimalParaApi(hematocrito),
  };
}

export function lactenteParaApi(l: Prisma.LactenteGetPayload<object>) {
  const { doadoraId: _doadoraId, dataNascimento, pesoNascer, comprimento, ...resto } = l;
  return {
    ...resto,
    dataNascimento: dataParaApi(dataNascimento),
    pesoNascer: decimalParaApi(pesoNascer),
    comprimento: decimalParaApi(comprimento),
  };
}
