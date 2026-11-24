import { Prisma } from '@prisma/client';
import { dataParaApi, decimalParaApi } from '../common/conversao';
import { CHAVES_POSTOS, CIDADE_COLETA_DOMICILIAR, RegraRota, regraDaRota } from '../coletas/rotas';

/**
 * Conversão do cadastro da doadora para a API. Os selects listam campo a campo o que sai do banco,
 * então o histórico de saúde nunca vem junto com o cadastro.
 */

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
  dataInicioFrasco: true,
  coletaComExamesAAtualizar: true,
  codigoAcessoExpiraEm: true,
  usuario: { select: { nome: true, email: true, telefone: true, googleSub: true } },
} satisfies Prisma.DoadoraSelect;

type DoadoraDoBanco = Prisma.DoadoraGetPayload<{ select: typeof selecaoDoadora }>;

export function doadoraParaApi(d: DoadoraDoBanco) {
  const { usuario, dataNascimento, dataDoacaoAnterior, dataValidadeExames, dataInicioFrasco, distanciaKmBlh, codigoAcessoExpiraEm, ...resto } = d;
  return {
    ...resto,
    nome: usuario.nome,
    email: usuario.email,
    telefone: usuario.telefone,
    // Conta criada pelo Google: entra pelo Google, sem senha nem código de acesso. O id da conta
    // Google não sai da API, só o fato de existir.
    contaGoogle: !!usuario.googleSub,
    // Até quando vale o código de acesso gerado pela equipe (null = nenhum em aberto). O código em si
    // nunca sai daqui: só é mostrado uma vez, na hora em que é gerado.
    codigoAcessoValidoAte: codigoAcessoExpiraEm && codigoAcessoExpiraEm > new Date() ? codigoAcessoExpiraEm.toISOString() : null,
    dataNascimento: dataParaApi(dataNascimento),
    dataDoacaoAnterior: dataParaApi(dataDoacaoAnterior),
    dataValidadeExames: dataParaApi(dataValidadeExames),
    dataInicioFrasco: dataParaApi(dataInicioFrasco),
    distanciaKmBlh: decimalParaApi(distanciaKmBlh),
    rotasDeColeta: rotasDaDoadora(resto),
  };
}

/**
 * Dias e período permitidos para esta doadora em cada local (RN01), calculados pela mesma regra do
 * agendamento. Assim a tela de nova visita mostra os dias certos sem repetir a regra no app.
 * domiciliar = null quando ela não pode receber em casa (fora de Rio Grande ou sem endereço).
 */
function rotasDaDoadora(d: { cidade: string | null; endereco: string | null; bairro: string | null }) {
  const emCasa = d.cidade === CIDADE_COLETA_DOMICILIAR && d.endereco && d.bairro;
  return {
    domiciliar: emCasa ? regraDaRota({ localColeta: 'domiciliar', postoSelecionado: null, bairro: d.bairro }) : null,
    postos: Object.fromEntries(
      CHAVES_POSTOS.map((posto) => [posto, regraDaRota({ localColeta: 'posto', postoSelecionado: posto, bairro: null })]),
    ) as Record<(typeof CHAVES_POSTOS)[number], RegraRota>,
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
