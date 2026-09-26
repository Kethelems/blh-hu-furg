import { Directory, File, Paths, UploadType } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

/**
 * Único ponto do app que conversa com a API. Toda tela usa estas funções em vez de fetch().
 *
 * O que ele resolve, para nenhuma tela ter de repetir:
 * - anexa o token guardado nas rotas autenticadas;
 * - desembrulha a resposta de sucesso { data } (ou { data, meta } nas listagens);
 * - transforma qualquer falha em ErroApi, com mensagem em português pronta para mostrar:
 *   - erro da API: usa a "message" que o backend já manda ({ statusCode, error, message });
 *   - sem internet ou servidor fora do ar: status 0 + aviso de conexão;
 *   - demora de mais de 15 s: cancela, para a tela não ficar carregando para sempre;
 * - sessão encerrada (token vencido = 401, ou cadastro inativado = 403 do guard): avisa o app
 *   uma única vez, e o app desloga e mostra o motivo. Nenhuma tela trata isso sozinha.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';
const TEMPO_LIMITE_MS = 15_000;
export const CHAVE_TOKEN = 'blh.token';

export const MENSAGEM_SEM_CONEXAO =
  'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
const MENSAGEM_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.';
const MENSAGEM_CADASTRO_INATIVO = 'Seu cadastro está inativo';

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

// O App registra aqui o que fazer quando a sessão cai (deslogar + mostrar o motivo).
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
}
export interface MetaPaginacao {
  total: number;
  page: number;
  pageSize: number;
}

async function cabecalhoAutorizacao(autenticada: boolean): Promise<Record<string, string>> {
  const token = autenticada ? await SecureStore.getItemAsync(CHAVE_TOKEN) : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Interpreta a resposta de qualquer chamada (JSON, upload ou download): erro → ErroApi com a
 * mensagem do backend (e aviso de sessão encerrada, se for o caso); sucesso sem { data } → erro.
 */
function interpretar<T>(status: number, json: RespostaJson<T> | null, autenticada: boolean): RespostaJson<T> & { data: T } {
  if (status < 200 || status >= 300) {
    const erro = new ErroApi(json?.message ?? MENSAGEM_GENERICA, status);
    // Só em rota autenticada: 401 no LOGIN é "senha errada", não "sessão caiu".
    const sessaoCaiu = status === 401 || (status === 403 && erro.message.startsWith(MENSAGEM_CADASTRO_INATIVO));
    if (autenticada && sessaoCaiu) aoEncerrarSessao?.(erro.message);
    throw erro;
  }
  // Sucesso sem o formato combinado { data } (ex.: um proxy devolvendo HTML): trata como erro
  // aqui, em vez de deixar a tela quebrar mais adiante ao ler um campo de "undefined".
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

/** Listagem paginada: devolve os itens e o meta (total, página), para "carregar mais". */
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
}

/**
 * Envia um arquivo como multipart/form-data (o mesmo formato do backend), com progresso
 * (0 a 1) e cancelamento (AbortSignal). Usa o upload nativo do Expo, que lê o arquivo direto
 * do armazenamento do celular, sem carregar tudo na memória do JavaScript.
 */
export async function enviarArquivo<T>(
  rota: string,
  arquivo: ArquivoEscolhido,
  parametros: Record<string, string>,
  { aoProgredir, sinal }: { aoProgredir?: (fracao: number) => void; sinal?: AbortSignal } = {},
): Promise<{ data: T; message?: string }> {
  let resultado: { status: number; body: string };
  try {
    resultado = await new File(arquivo.uri).upload(`${API_URL}${rota}`, {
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
    // Sem resposta do servidor: ou a pessoa cancelou, ou a conexão caiu no meio do envio.
    if (sinal?.aborted) throw new ErroApi('Envio cancelado.', -1);
    throw new ErroApi(MENSAGEM_SEM_CONEXAO, 0);
  }

  let json: RespostaJson<T> | null = null;
  try {
    json = JSON.parse(resultado.body) as RespostaJson<T>;
  } catch {
    json = null;
  }
  return interpretar<T>(resultado.status, json, true);
}

/**
 * Baixa um arquivo protegido (com o token) para a pasta temporária do app e devolve o arquivo
 * local. Quem chama deve apagá-lo depois de mostrar (dado de saúde não fica guardado no celular).
 */
export async function baixarArquivo(rota: string): Promise<File> {
  const pasta = new Directory(Paths.cache, 'documentos');
  if (!pasta.exists) pasta.create({ intermediates: true });
  try {
    return await File.downloadFileAsync(`${API_URL}${rota}`, pasta, {
      headers: await cabecalhoAutorizacao(true),
      idempotent: true,
    });
  } catch (e) {
    // O download nativo não devolve o corpo do erro; o status vem no texto do erro.
    const status = Number(/\b(4\d\d|5\d\d)\b/.exec(e instanceof Error ? e.message : '')?.[1] ?? 0);
    if (status === 403) throw new ErroApi('Você não tem permissão para abrir este documento.', 403);
    if (status === 404) throw new ErroApi('Documento não encontrado.', 404);
    if (status === 401) {
      aoEncerrarSessao?.('Sua sessão expirou. Entre novamente.');
      throw new ErroApi('Sua sessão expirou. Entre novamente.', 401);
    }
    throw new ErroApi(status ? MENSAGEM_GENERICA : MENSAGEM_SEM_CONEXAO, status);
  }
}
