import { Doadora, HistoricoSaude, Lactente } from '../tipos';
import {
  cpfValido,
  dataBrParaIso,
  dataNoFuturo,
  emailValido,
  isoParaDataBr,
  mascaraCep,
  mascaraCpf,
  mascaraTelefone,
  numeroBrParaNumero,
  numeroParaTextoBr,
  somenteDigitos,
  textoOuNulo,
} from './conversores';

/**
 * Estado, validação e conversão de cada parte da ficha (Você, Moradia, Saúde, Bebê).
 *
 * No formulário, tudo que é digitado fica como TEXTO ("20/04/1995", "1,65"), porque é o que
 * aparece no campo. A conversão para o formato da API ("1995-04-20", 1.65) só acontece no envio.
 * As regras e os limites são os mesmos do backend, para o erro aparecer na hora. O backend
 * valida de novo e é quem decide.
 */
export type Erros<T> = Partial<Record<keyof T, string>>;
type Alterar<T> = <K extends keyof T>(campo: K, valor: T[K]) => void;
export type PropsFormulario<T> = { valores: T; alterar: Alterar<T>; erros: Erros<T> };

const semErros = <T>(erros: Erros<T>) => Object.keys(erros).length === 0;

/** Valida uma data digitada (dd/mm/aaaa). Vazia é aceita quando o campo é opcional. */
function erroData(texto: string, { obrigatoria = false, nome = 'data' } = {}): string | undefined {
  if (texto.trim() === '') return obrigatoria ? `Informe a ${nome}.` : undefined;
  const iso = dataBrParaIso(texto);
  if (!iso) return `Informe a ${nome} no formato dd/mm/aaaa.`;
  if (dataNoFuturo(iso)) return `A ${nome} não pode estar no futuro.`;
  return undefined;
}

/** Valida um número digitado dentro de uma faixa. Vazio é aceito (campo opcional). */
function erroNumero(texto: string, min: number, max: number, mensagem: string): string | undefined {
  const numero = numeroBrParaNumero(texto);
  if (numero === null) return undefined;
  return Number.isNaN(numero) || numero < min || numero > max ? mensagem : undefined;
}

const numeroOuNulo = (texto: string) => numeroBrParaNumero(texto);

// =============================================================================
// Etapa "Você"
// =============================================================================

export interface EstadoVoce {
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  nomeMae: string;
  prontuario: string;
  cns: string;
  corRaca: string | null;
  estadoCivil: string | null;
  escolaridade: string | null;
  profissao: string;
  naturalidade: string;
  jaDoouAntes: boolean | null;
  dataDoacaoAnterior: string;
}

export const voceVazio = (): EstadoVoce => ({
  nome: '',
  email: '',
  cpf: '',
  dataNascimento: '',
  telefone: '',
  nomeMae: '',
  prontuario: '',
  cns: '',
  corRaca: null,
  estadoCivil: null,
  escolaridade: null,
  profissao: '',
  naturalidade: '',
  jaDoouAntes: null,
  dataDoacaoAnterior: '',
});

export const voceDeDoadora = (d: Doadora): EstadoVoce => ({
  nome: d.nome,
  email: d.email,
  cpf: mascaraCpf(d.cpf),
  dataNascimento: isoParaDataBr(d.dataNascimento),
  telefone: d.telefone ? mascaraTelefone(d.telefone) : '',
  nomeMae: d.nomeMae ?? '',
  prontuario: d.prontuario ?? '',
  cns: d.cns ?? '',
  corRaca: d.corRaca,
  estadoCivil: d.estadoCivil,
  escolaridade: d.escolaridade,
  profissao: d.profissao ?? '',
  naturalidade: d.naturalidade ?? '',
  jaDoouAntes: d.jaDoouAntes,
  dataDoacaoAnterior: isoParaDataBr(d.dataDoacaoAnterior),
});

export function validarVoce(v: EstadoVoce): Erros<EstadoVoce> {
  const erros: Erros<EstadoVoce> = {};
  const nome = v.nome.trim();
  if (nome.length < 3) erros.nome = 'Informe o nome completo.';
  if (!emailValido(v.email)) erros.email = 'Informe um e-mail válido.';
  if (!cpfValido(v.cpf)) erros.cpf = 'Informe um CPF válido.';
  erros.dataNascimento = erroData(v.dataNascimento, { obrigatoria: true, nome: 'data de nascimento' });
  const telefone = somenteDigitos(v.telefone);
  if (telefone && (telefone.length < 10 || telefone.length > 11)) erros.telefone = 'Informe um telefone válido com DDD.';
  const cns = somenteDigitos(v.cns);
  if (cns && cns.length !== 15) erros.cns = 'O Cartão SUS deve ter 15 dígitos.';
  if (v.jaDoouAntes) erros.dataDoacaoAnterior = erroData(v.dataDoacaoAnterior, { nome: 'data da doação anterior' });
  return limpar(erros);
}

export const voceParaApi = (v: EstadoVoce) => ({
  nome: v.nome.trim(),
  email: v.email.trim().toLowerCase(),
  cpf: somenteDigitos(v.cpf),
  dataNascimento: dataBrParaIso(v.dataNascimento),
  telefone: textoOuNulo(somenteDigitos(v.telefone)),
  nomeMae: textoOuNulo(v.nomeMae),
  prontuario: textoOuNulo(v.prontuario),
  cns: textoOuNulo(somenteDigitos(v.cns)),
  corRaca: v.corRaca,
  estadoCivil: v.estadoCivil,
  escolaridade: v.escolaridade,
  profissao: textoOuNulo(v.profissao),
  naturalidade: textoOuNulo(v.naturalidade),
  jaDoouAntes: v.jaDoouAntes,
  // Só manda a data se ela disse que já doou (o backend recusa a combinação contraditória).
  dataDoacaoAnterior: v.jaDoouAntes ? dataBrParaIso(v.dataDoacaoAnterior) : null,
});

// =============================================================================
// Etapa "Moradia"
// =============================================================================

export interface EstadoMoradia {
  cep: string;
  endereco: string;
  bairro: string;
  complemento: string;
  cidade: string | null;
  pontoReferencia: string;
  aguaEncanada: boolean | null;
  redeEsgoto: boolean | null;
  possuiFreezer: boolean | null;
  energiaEletrica: boolean | null;
  rendaFamiliar: string | null;
}

export const moradiaVazia = (): EstadoMoradia => ({
  cep: '',
  endereco: '',
  bairro: '',
  complemento: '',
  cidade: null,
  pontoReferencia: '',
  aguaEncanada: null,
  redeEsgoto: null,
  possuiFreezer: null,
  energiaEletrica: null,
  rendaFamiliar: null,
});

export const moradiaDeDoadora = (d: Doadora): EstadoMoradia => ({
  cep: d.cep ? mascaraCep(d.cep) : '',
  endereco: d.endereco ?? '',
  bairro: d.bairro ?? '',
  complemento: d.complemento ?? '',
  cidade: d.cidade,
  pontoReferencia: d.pontoReferencia ?? '',
  aguaEncanada: d.aguaEncanada,
  redeEsgoto: d.redeEsgoto,
  possuiFreezer: d.possuiFreezer,
  energiaEletrica: d.energiaEletrica,
  rendaFamiliar: d.rendaFamiliar,
});

export function validarMoradia(m: EstadoMoradia): Erros<EstadoMoradia> {
  const erros: Erros<EstadoMoradia> = {};
  const cep = somenteDigitos(m.cep);
  if (cep && cep.length !== 8) erros.cep = 'Informe um CEP válido (8 dígitos).';
  // As quatro condições de moradia são obrigatórias (NN no modelo): requisitos sanitários da coleta.
  const pergunta = 'Responda sim ou não.';
  if (m.aguaEncanada === null) erros.aguaEncanada = pergunta;
  if (m.redeEsgoto === null) erros.redeEsgoto = pergunta;
  if (m.possuiFreezer === null) erros.possuiFreezer = pergunta;
  if (m.energiaEletrica === null) erros.energiaEletrica = pergunta;
  return erros;
}

export const moradiaParaApi = (m: EstadoMoradia) => ({
  cep: textoOuNulo(somenteDigitos(m.cep)),
  endereco: textoOuNulo(m.endereco),
  bairro: textoOuNulo(m.bairro),
  complemento: textoOuNulo(m.complemento),
  cidade: m.cidade,
  pontoReferencia: textoOuNulo(m.pontoReferencia),
  aguaEncanada: m.aguaEncanada,
  redeEsgoto: m.redeEsgoto,
  possuiFreezer: m.possuiFreezer,
  energiaEletrica: m.energiaEletrica,
  rendaFamiliar: m.rendaFamiliar,
});

// =============================================================================
// Etapa "Saúde" (vai para historico_saude, rota própria)
// =============================================================================

type Resultado = HistoricoSaude['exameHiv'];

export interface EstadoSaude {
  tipoParto: HistoricoSaude['tipoParto'];
  dataParto: string;
  localPreNatal: string;
  numeroConsultasPreNatal: string;
  redePreNatal: string | null;
  idadeGestacionalParto: string;
  altura: string;
  pesoGestacionalInicial: string;
  pesoGestacionalFinal: string;
  tabagismo: boolean | null;
  etilismo: boolean | null;
  drogasIlicitas: boolean | null;
  medicacaoUso: boolean | null;
  transfusaoSanguinea: boolean | null;
  intercorrenciasGestacao: boolean | null;
  exameHiv: Resultado;
  exameSifilis: Resultado;
  exameHbsag: Resultado;
  exameHtlv: Resultado;
  hemoglobina: string;
  hematocrito: string;
  testeRapidoCo: Resultado;
  ftaAbs: Resultado;
  motivoBusca: HistoricoSaude['motivoBusca'];
  declaraLeiteExcedente: boolean | null;
}

export const saudeVazia = (): EstadoSaude => ({
  tipoParto: null,
  dataParto: '',
  localPreNatal: '',
  numeroConsultasPreNatal: '',
  redePreNatal: null,
  idadeGestacionalParto: '',
  altura: '',
  pesoGestacionalInicial: '',
  pesoGestacionalFinal: '',
  tabagismo: null,
  etilismo: null,
  drogasIlicitas: null,
  medicacaoUso: null,
  transfusaoSanguinea: null,
  intercorrenciasGestacao: null,
  exameHiv: null,
  exameSifilis: null,
  exameHbsag: null,
  exameHtlv: null,
  hemoglobina: '',
  hematocrito: '',
  testeRapidoCo: null,
  ftaAbs: null,
  motivoBusca: null,
  declaraLeiteExcedente: null,
});

export const saudeDeHistorico = (h: HistoricoSaude | null): EstadoSaude =>
  h
    ? {
        ...h,
        dataParto: isoParaDataBr(h.dataParto),
        localPreNatal: h.localPreNatal ?? '',
        numeroConsultasPreNatal: h.numeroConsultasPreNatal === null ? '' : String(h.numeroConsultasPreNatal),
        idadeGestacionalParto: h.idadeGestacionalParto ?? '',
        altura: numeroParaTextoBr(h.altura),
        pesoGestacionalInicial: numeroParaTextoBr(h.pesoGestacionalInicial),
        pesoGestacionalFinal: numeroParaTextoBr(h.pesoGestacionalFinal),
        hemoglobina: numeroParaTextoBr(h.hemoglobina),
        hematocrito: numeroParaTextoBr(h.hematocrito),
      }
    : saudeVazia();

export function validarSaude(s: EstadoSaude): Erros<EstadoSaude> {
  return limpar<EstadoSaude>({
    dataParto: erroData(s.dataParto, { nome: 'data do parto' }),
    numeroConsultasPreNatal: erroNumero(s.numeroConsultasPreNatal, 0, 50, 'Confira o número de consultas.'),
    altura: erroNumero(s.altura, 1, 2.2, 'Informe a altura em metros (ex.: 1,65).'),
    pesoGestacionalInicial: erroNumero(s.pesoGestacionalInicial, 30, 250, 'Confira o peso inicial (em quilos).'),
    pesoGestacionalFinal: erroNumero(s.pesoGestacionalFinal, 30, 250, 'Confira o peso final (em quilos).'),
    hemoglobina: erroNumero(s.hemoglobina, 0, 30, 'Confira o valor da hemoglobina (g/dL).'),
    hematocrito: erroNumero(s.hematocrito, 0, 100, 'Confira o valor do hematócrito (%).'),
  });
}

export const saudeParaApi = (s: EstadoSaude) => ({
  ...s,
  dataParto: dataBrParaIso(s.dataParto),
  localPreNatal: textoOuNulo(s.localPreNatal),
  numeroConsultasPreNatal: numeroOuNulo(s.numeroConsultasPreNatal),
  idadeGestacionalParto: textoOuNulo(s.idadeGestacionalParto),
  altura: numeroOuNulo(s.altura),
  pesoGestacionalInicial: numeroOuNulo(s.pesoGestacionalInicial),
  pesoGestacionalFinal: numeroOuNulo(s.pesoGestacionalFinal),
  hemoglobina: numeroOuNulo(s.hemoglobina),
  hematocrito: numeroOuNulo(s.hematocrito),
});

/** Nada preenchido na etapa Saúde → não envia histórico (fica "não preenchido", não uma linha vazia). */
export const saudeEstaVazia = (s: EstadoSaude) => Object.values(saudeParaApi(s)).every((v) => v === null);

// =============================================================================
// Etapa "Bebê" (lactente)
// =============================================================================

export interface EstadoBebe {
  nome: string;
  dataNascimento: string;
  sexo: Lactente['sexo'];
  idadeGestacional: string;
  pesoNascer: string;
  comprimento: string;
  amamentacaoMaterna: boolean | null;
  cns: string;
  po: string;
}

export const bebeVazio = (): EstadoBebe => ({
  nome: '',
  dataNascimento: '',
  sexo: null,
  idadeGestacional: '',
  pesoNascer: '',
  comprimento: '',
  amamentacaoMaterna: null,
  cns: '',
  po: '',
});

export const bebeDeLactente = (l: Lactente): EstadoBebe => ({
  nome: l.nome ?? '',
  dataNascimento: isoParaDataBr(l.dataNascimento),
  sexo: l.sexo,
  idadeGestacional: l.idadeGestacional ?? '',
  pesoNascer: numeroParaTextoBr(l.pesoNascer),
  comprimento: numeroParaTextoBr(l.comprimento),
  amamentacaoMaterna: l.amamentacaoMaterna,
  cns: l.cns ?? '',
  po: l.po ?? '',
});

export function validarBebe(b: EstadoBebe): Erros<EstadoBebe> {
  const cns = somenteDigitos(b.cns);
  return limpar<EstadoBebe>({
    dataNascimento: erroData(b.dataNascimento, { nome: 'data de nascimento do bebê' }),
    pesoNascer: erroNumero(b.pesoNascer, 0.2, 7, 'Informe o peso em quilos (ex.: 3,250).'),
    comprimento: erroNumero(b.comprimento, 20, 70, 'Informe o comprimento em centímetros (ex.: 49,5).'),
    cns: cns && cns.length !== 15 ? 'O Cartão SUS do bebê deve ter 15 dígitos.' : undefined,
  });
}

export const bebeParaApi = (b: EstadoBebe) => ({
  nome: textoOuNulo(b.nome),
  dataNascimento: dataBrParaIso(b.dataNascimento),
  sexo: b.sexo,
  idadeGestacional: textoOuNulo(b.idadeGestacional),
  pesoNascer: numeroOuNulo(b.pesoNascer),
  comprimento: numeroOuNulo(b.comprimento),
  amamentacaoMaterna: b.amamentacaoMaterna,
  cns: textoOuNulo(somenteDigitos(b.cns)),
  po: textoOuNulo(b.po),
});

export const bebeEstaVazio = (b: EstadoBebe) => Object.values(bebeParaApi(b)).every((v) => v === null);

// -----------------------------------------------------------------------------

/** Remove as chaves sem erro (undefined), para "sem erros" ser simplesmente um objeto vazio. */
function limpar<T>(erros: Erros<T>): Erros<T> {
  return Object.fromEntries(Object.entries(erros).filter(([, v]) => v !== undefined)) as Erros<T>;
}

export const valido = semErros;
