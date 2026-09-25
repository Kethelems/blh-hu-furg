import * as SecureStore from 'expo-secure-store';

/**
 * Único ponto do app que conversa com a API. Toda tela chama requisicao() em vez de fetch().
 *
 * O que ele resolve, para nenhuma tela ter de repetir:
 * - anexa o token guardado nas rotas autenticadas;
 * - desembrulha a resposta de sucesso { data } e devolve só o "data";
 * - transforma qualquer falha em ErroApi, com mensagem em português pronta para mostrar:
 *   - erro da API: usa a "message" que o backend já manda ({ statusCode, error, message });
 *   - sem internet ou servidor fora do ar: status 0 + aviso de conexão;
 *   - demora de mais de 15 s: cancela, para a tela não ficar carregando para sempre;
 * - sessão encerrada (token vencido = 401, ou cadastro inativado = 403 do guard): avisa o app
 *   uma única vez, e o app desloga e mostra o motivo. Nenhuma tela trata isso sozinha.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';
const TEMPO_LIMITE_MS = 15_000;
export const CHAVE_TOKEN = 'blh.token';

export const MENSAGEM_SEM_CONEXAO =
  'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.';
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

export async function requisicao<T>(rota: string, { metodo = 'GET', corpo, autenticada = false }: Opcoes = {}): Promise<T> {
  const token = autenticada ? await SecureStore.getItemAsync(CHAVE_TOKEN) : null;
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${rota}`, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi(MENSAGEM_SEM_CONEXAO, 0);
  } finally {
    clearTimeout(temporizador);
  }

  const json = (await resposta.json().catch(() => null)) as { data?: T; message?: string } | null;

  if (!resposta.ok) {
    const erro = new ErroApi(json?.message ?? 'Ocorreu um erro inesperado. Tente novamente.', resposta.status);
    // Só em rota autenticada: 401 no LOGIN é "senha errada", não "sessão caiu".
    const sessaoCaiu = resposta.status === 401 || (resposta.status === 403 && erro.message.startsWith(MENSAGEM_CADASTRO_INATIVO));
    if (autenticada && sessaoCaiu) aoEncerrarSessao?.(erro.message);
    throw erro;
  }
  // Sucesso sem o formato combinado { data } (ex.: um proxy devolvendo HTML): trata como erro
  // aqui, em vez de deixar a tela quebrar mais adiante ao ler um campo de "undefined".
  if (!json || !('data' in json)) {
    throw new ErroApi('Resposta inesperada do servidor. Tente novamente.', resposta.status);
  }
  return json.data as T;
}
