/**
 * Respostas de sucesso seguem { data, message? } ou { data, meta } (paginação).
 *
 * Por padrão o controller devolve só o objeto e o RespostaInterceptor embrulha em { data }.
 * Quando precisar de "message" ou "meta", o controller devolve uma instância de Resposta,
 * e o interceptor a envia como está.
 *
 * Por que uma classe e não "se o objeto já tem data, não embrulha"? Porque há tabela com
 * coluna chamada "data" (relatorio_rota.data). Um relatório seria confundido com uma
 * resposta já embrulhada. Com instanceof não há ambiguidade.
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

  /** Ex.: return Resposta.comMensagem(coleta, 'Coleta agendada com sucesso.'); */
  static comMensagem<T>(data: T, message: string): Resposta<T> {
    return new Resposta(data, message);
  }

  /** Ex.: return Resposta.paginada(doadoras, { total, page, pageSize }); */
  static paginada<T>(data: T[], meta: MetaPaginacao): Resposta<T[]> {
    return new Resposta(data, undefined, meta);
  }
}
