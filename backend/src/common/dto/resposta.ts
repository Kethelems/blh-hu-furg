/**
 * Resposta de sucesso com "message" ou "meta". O interceptor envia instâncias desta classe como
 * estão e embrulha o resto em { data }. É uma classe (e não uma checagem de "já tem data")
 * porque existe coluna chamada "data" (relatorio_rota), que seria confundida.
 */
export interface MetaPaginacao {
  total: number;
  page: number;
  pageSize: number;
}

export class Resposta<T> {
  private constructor(
    readonly data: T,
    readonly message?: string,
    readonly meta?: MetaPaginacao,
  ) {}

  static comMensagem<T>(data: T, message: string): Resposta<T> {
    return new Resposta(data, message);
  }

  static paginada<T>(data: T[], meta: MetaPaginacao): Resposta<T[]> {
    return new Resposta(data, undefined, meta);
  }
}
