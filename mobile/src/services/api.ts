import Constants from 'expo-constants';
import { Directory, File, Paths, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';
import { obterToken } from './armazenamento';

/**
 * Único ponto do app que chama a API. Anexa o token, desembrulha { data } e transforma qualquer
 * falha em ErroApi com mensagem em português (inclusive sem conexão e após 60 s sem resposta).
 * Se a sessão cair (401, ou 403 de cadastro inativo), avisa o app, que desloga.
 */
export const API_URL = Platform.OS === 'web' ? (process.env.EXPO_PUBLIC_API_URL_WEB ?? 'http://localhost:3000') : urlNoCelular();

/**
 * Endereço da API no celular: o do .env, se houver; senão, o IP do computador onde o Expo está
 * rodando (hostUri), que funciona no emulador e no celular no mesmo Wi-Fi; por último, 10.0.2.2,
 * que é o computador visto de dentro do emulador Android.
 */
function urlNoCelular(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:3000`;
  return 'http://10.0.2.2:3000';
}
// 60 s: a API no plano gratuito do Render "dorme" sem uso e leva cerca de 50 s para acordar.
// Sem internet o erro aparece na hora (o pedido nem sai); a espera só vale para servidor lento.
const TEMPO_LIMITE_MS = 60_000;

export const MENSAGEM_SEM_CONEXAO =
  'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
const MENSAGEM_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.';
// Código fixo que o backend manda no 403 de cadastro arquivado (não depende do texto da mensagem).
const CODIGO_CADASTRO_INATIVO = 'CADASTRO_INATIVO';

export class ErroApi extends Error {
  /** status 0 = não chegou resposta (sem conexão ou tempo esgotado). */
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }

  get semConexao(): boolean {
    return this.status === 0;
  }
}

// O App registra aqui o que fazer quando a sessão cai.
let aoEncerrarSessao: ((motivo: string) => void) | null = null;
export function definirAoEncerrarSessao(funcao: (motivo: string) => void): void {
  aoEncerrarSessao = funcao;
}

interface Opcoes {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT';
  corpo?: unknown;
  /** true = rota que exige login: anexa o token guardado. */
  autenticada?: boolean;
}

interface RespostaJson<T> {
  data?: T;
  meta?: MetaPaginacao;
  message?: string;
  codigo?: string;
}
export interface MetaPaginacao {
  total: number;
  page: number;
  pageSize: number;
}

async function cabecalhoAutorizacao(autenticada: boolean): Promise<Record<string, string>> {
  const token = autenticada ? await obterToken() : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Interpreta a resposta de qualquer chamada e transforma erro em ErroApi. */
function interpretar<T>(status: number, json: RespostaJson<T> | null, autenticada: boolean): RespostaJson<T> & { data: T } {
  if (status < 200 || status >= 300) {
    const erro = new ErroApi(json?.message ?? MENSAGEM_GENERICA, status);
    // Só em rota autenticada: no login, 401 significa senha errada.
    const sessaoCaiu = status === 401 || (status === 403 && json?.codigo === CODIGO_CADASTRO_INATIVO);
    if (autenticada && sessaoCaiu) aoEncerrarSessao?.(erro.message);
    throw erro;
  }
  // Resposta fora do formato { data } é tratada como erro.
  if (!json || !('data' in json)) {
    throw new ErroApi('Resposta inesperada do servidor. Tente novamente.', status);
  }
  return json as RespostaJson<T> & { data: T };
}

async function chamar<T>(rota: string, { metodo = 'GET', corpo, autenticada = false }: Opcoes) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${rota}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(await cabecalhoAutorizacao(autenticada)) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi(MENSAGEM_SEM_CONEXAO, 0);
  } finally {
    clearTimeout(temporizador);
  }

  const json = (await resposta.json().catch(() => null)) as RespostaJson<T> | null;
  return interpretar<T>(resposta.status, json, autenticada);
}

export async function requisicao<T>(rota: string, opcoes: Opcoes = {}): Promise<T> {
  return (await chamar<T>(rota, opcoes)).data;
}

/** Lista paginada: itens e meta (total, página). */
export async function requisicaoPaginada<T>(rota: string): Promise<{ itens: T[]; meta: MetaPaginacao }> {
  const resposta = await chamar<T[]>(rota, { autenticada: true });
  return { itens: resposta.data, meta: resposta.meta ?? { total: resposta.data.length, page: 1, pageSize: resposta.data.length } };
}

// -----------------------------------------------------------------------------
// Arquivos (documentos e exames)
// -----------------------------------------------------------------------------

export interface ArquivoEscolhido {
  uri: string;
  mimeType: string;
  nome: string;
  tamanho: number | null;
  /** Só no navegador: o arquivo escolhido (não há caminho no disco). */
  blobWeb?: Blob;
}

type OpcoesEnvio = { aoProgredir?: (fracao: number) => void; sinal?: AbortSignal };

/**
 * Envia um arquivo (multipart/form-data) com progresso e cancelamento. No celular usa o upload
 * nativo do Expo; no navegador, XMLHttpRequest, que informa o progresso.
 */
export async function enviarArquivo<T>(
  rota: string,
  arquivo: ArquivoEscolhido,
  parametros: Record<string, string>,
  opcoes: OpcoesEnvio = {},
): Promise<{ data: T; message?: string }> {
  const resultado = Platform.OS === 'web' ? await enviarNoNavegador(rota, arquivo, parametros, opcoes) : await enviarNoCelular(rota, arquivo, parametros, opcoes);

  let json: RespostaJson<T> | null = null;
  try {
    json = JSON.parse(resultado.body) as RespostaJson<T>;
  } catch {
    json = null;
  }
  return interpretar<T>(resultado.status, json, true);
}

async function enviarNoCelular(rota: string, arquivo: ArquivoEscolhido, parametros: Record<string, string>, { aoProgredir, sinal }: OpcoesEnvio) {
  try {
    return await new File(arquivo.uri).upload(`${API_URL}${rota}`, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: 'arquivo',
      mimeType: arquivo.mimeType,
      parameters: parametros,
      headers: await cabecalhoAutorizacao(true),
      onProgress: ({ bytesSent, totalBytes }) => aoProgredir?.(totalBytes > 0 ? bytesSent / totalBytes : 0),
      signal: sinal,
    });
  } catch {
    // Sem resposta: cancelado ou conexão perdida.
    if (sinal?.aborted) throw new ErroApi('Envio cancelado.', -1);
    throw new ErroApi(MENSAGEM_SEM_CONEXAO, 0);
  }
}

async function enviarNoNavegador(rota: string, arquivo: ArquivoEscolhido, parametros: Record<string, string>, { aoProgredir, sinal }: OpcoesEnvio) {
  // Alguns navegadores só entregam um endereço temporário do arquivo.
  const conteudo = arquivo.blobWeb ?? (await fetch(arquivo.uri).then((r) => r.blob()).catch(() => null));
  if (!conteudo) throw new ErroApi('Não foi possível ler o arquivo escolhido.', 0);
  const formulario = new FormData();
  for (const [chave, valor] of Object.entries(parametros)) formulario.append(chave, valor);
  formulario.append('arquivo', conteudo, arquivo.nome);
  const cabecalhos = await cabecalhoAutorizacao(true);

  return new Promise<{ status: number; body: string }>((resolver, rejeitar) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${rota}`);
    for (const [nome, valor] of Object.entries(cabecalhos)) xhr.setRequestHeader(nome, valor);
    xhr.upload.onprogress = (e) => e.lengthComputable && aoProgredir?.(e.loaded / e.total);
    xhr.onload = () => resolver({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => rejeitar(new ErroApi(MENSAGEM_SEM_CONEXAO, 0));
    xhr.onabort = () => rejeitar(new ErroApi('Envio cancelado.', -1));
    sinal?.addEventListener('abort', () => xhr.abort());
    xhr.send(formulario);
  });
}

/** Documento baixado; apagar() descarta a cópia local. */
export interface ArquivoBaixado {
  uri: string;
  ehPdf: boolean;
  apagar: () => void;
}

/**
 * Baixa um arquivo protegido. Por ser dado de saúde, é temporário: vai para a pasta temporária
 * (celular) ou fica na memória da aba (navegador), e quem chama deve usar apagar() depois.
 */
export async function baixarArquivo(rota: string): Promise<ArquivoBaixado> {
  return Platform.OS === 'web' ? baixarNoNavegador(rota) : baixarNoCelular(rota);
}

async function baixarNoCelular(rota: string): Promise<ArquivoBaixado> {
  const pasta = new Directory(Paths.cache, 'documentos');
  if (!pasta.exists) pasta.create({ intermediates: true });
  try {
    const arquivo = await File.downloadFileAsync(`${API_URL}${rota}`, pasta, {
      headers: await cabecalhoAutorizacao(true),
      idempotent: true,
    });
    return {
      uri: arquivo.uri,
      ehPdf: arquivo.name.toLowerCase().endsWith('.pdf'),
      apagar: () => {
        try {
          if (arquivo.exists) arquivo.delete();
        } catch {
          // Se falhar, o sistema limpa a pasta temporária depois.
        }
      },
    };
  } catch (e) {
    // O download nativo só informa o status no texto do erro.
    throw erroDeDownload(Number(/\b(4\d\d|5\d\d)\b/.exec(e instanceof Error ? e.message : '')?.[1] ?? 0));
  }
}

async function baixarNoNavegador(rota: string): Promise<ArquivoBaixado> {
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${rota}`, { headers: await cabecalhoAutorizacao(true) });
  } catch {
    throw new ErroApi(MENSAGEM_SEM_CONEXAO, 0);
  }
  if (!resposta.ok) throw erroDeDownload(resposta.status);
  const conteudo = await resposta.blob();
  const uri = URL.createObjectURL(conteudo);
  return { uri, ehPdf: conteudo.type === 'application/pdf', apagar: () => URL.revokeObjectURL(uri) };
}

function erroDeDownload(status: number): ErroApi {
  if (status === 403) return new ErroApi('Você não tem permissão para abrir este documento.', 403);
  if (status === 404) return new ErroApi('Documento não encontrado.', 404);
  if (status === 401) {
    aoEncerrarSessao?.('Sua sessão expirou. Entre novamente.');
    return new ErroApi('Sua sessão expirou. Entre novamente.', 401);
  }
  return new ErroApi(status ? MENSAGEM_GENERICA : MENSAGEM_SEM_CONEXAO, status);
}