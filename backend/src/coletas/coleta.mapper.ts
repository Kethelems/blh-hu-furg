import { Prisma } from '@prisma/client';
import { hojeNoBlh } from '../common/datas';
import { dataParaApi, decimalParaApi } from '../doadoras/doadora.mapper';
import { POSTOS, Posto, regraDaRota } from './rotas';

/**
 * Coleta do banco para o formato da API (datas "AAAA-MM-DD", decimal como número). Cada coleta
 * sai com a regra da rota (RN01), para o app mostrar os dias permitidos sem repetir a regra.
 */

export const selecaoColeta = {
  id: true,
  doadoraId: true,
  tipo: true,
  dataAgendada: true,
  periodo: true,
  localColeta: true,
  postoSelecionado: true,
  endereco: true,
  bairro: true,
  quantidadeFrascos: true,
  statusColeta: true,
  observacoes: true,
  criadoEm: true,
  doadora: { select: { matricula: true, usuario: { select: { nome: true } } } },
  registroColeta: true,
} satisfies Prisma.ColetaSelect;

type ColetaDoBanco = Prisma.ColetaGetPayload<{ select: typeof selecaoColeta }>;
type RegistroDoBanco = NonNullable<ColetaDoBanco['registroColeta']>;

// data_realizada tem hora. O dia é gravado ao meio-dia de Brasília: à meia-noite UTC ele
// apareceria como o dia anterior no Brasil.
export const diaParaMomento = (dia: string) => new Date(`${dia}T12:00:00-03:00`);
const momentoParaDia = (momento: Date | null) => (momento ? dataParaApi(hojeNoBlh(momento)) : null);

function registroParaApi(registro: RegistroDoBanco) {
  return {
    id: registro.id,
    dataRealizada: momentoParaDia(registro.dataRealizada),
    dataPrimeiraColeta: dataParaApi(registro.dataPrimeiraColeta),
    volumeMl: decimalParaApi(registro.volumeMl),
    numeroFrasco: registro.numeroFrasco,
    tipoFrasco: registro.tipoFrasco,
    numeroAtendimento: registro.numeroAtendimento,
    freezer: registro.freezer,
    gaveta: registro.gaveta,
    numeroCaixa: registro.numeroCaixa,
    statusConformidade: registro.statusConformidade,
    volumeDescartadoMl: decimalParaApi(registro.volumeDescartadoMl),
    dataPasteurizacao: dataParaApi(registro.dataPasteurizacao),
    resultadoLaboratorio: registro.resultadoLaboratorio,
    observacoes: registro.observacoes,
  };
}

export function coletaParaApi(coleta: ColetaDoBanco) {
  return {
    id: coleta.id,
    doadora: { id: coleta.doadoraId, nome: coleta.doadora.usuario.nome, matricula: coleta.doadora.matricula },
    tipo: coleta.tipo,
    statusColeta: coleta.statusColeta,
    localColeta: coleta.localColeta,
    postoSelecionado: coleta.postoSelecionado,
    nomePosto: coleta.postoSelecionado ? (POSTOS[coleta.postoSelecionado as Posto] ?? coleta.postoSelecionado) : null,
    endereco: coleta.endereco,
    bairro: coleta.bairro,
    quantidadeFrascos: coleta.quantidadeFrascos,
    dataAgendada: dataParaApi(coleta.dataAgendada),
    periodo: coleta.periodo,
    observacoes: coleta.observacoes,
    criadoEm: coleta.criadoEm.toISOString(),
    rota: regraDaRota(coleta),
    registro: coleta.registroColeta ? registroParaApi(coleta.registroColeta) : null,
  };
}

export type ColetaApi = ReturnType<typeof coletaParaApi>;
