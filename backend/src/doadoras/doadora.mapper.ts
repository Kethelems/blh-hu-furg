import { Prisma } from '@prisma/client';

/**
 * Conversão entre o formato do banco (Prisma) e o formato da API.
 *
 * Por que existe:
 * - Datas "date" chegam do Prisma como Date com hora (2026-03-10T00:00:00.000Z). Para a API,
 *   uma data de nascimento é só "2026-03-10".
 * - Colunas decimal chegam como objeto Decimal, que o JSON transformaria em TEXTO ("1.65").
 *   O app espera número (1.65).
 * - As seleções (select) definem campo a campo o que sai do banco: o histórico de saúde nunca
 *   entra na consulta do cadastro, então não tem como "vazar" junto por descuido.
 */

export const dataParaApi = (data: Date | null): string | null => (data ? data.toISOString().slice(0, 10) : null);
// Number() converte tanto o Decimal do Prisma quanto um number comum.
export const decimalParaApi = (valor: Prisma.Decimal | number | null): number | null => (valor === null ? null : Number(valor));

/** "2026-03-10" → Date à meia-noite UTC (coluna date). undefined continua undefined (= "não mexer"). */
export function dataParaBanco(valor: string | null | undefined): Date | null | undefined {
  if (valor === undefined || valor === null) return valor;
  return new Date(`${valor}T00:00:00Z`);
}

// ---------------------------------------------------------------------------
// Doadora (cadastro, sem dado de saúde)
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

/** Versão curta para a listagem da equipe (não carrega a ficha inteira de cada doadora). */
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
  // Só para saber se o kit já foi entregue: no máximo 1 entrega realizada, e só o id.
  coletas: { where: { tipo: 'entrega_kit', statusColeta: 'realizada' }, select: { id: true }, take: 1 },
} satisfies Prisma.DoadoraSelect;

/** kitEntregue: a lista mostra "Aguardando kit" para quem está apta, mas ainda não recebeu o kit. */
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
