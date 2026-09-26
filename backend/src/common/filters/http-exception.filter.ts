import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { RespostaErro } from '../dto/resposta-erro.dto';

/**
 * Filtro global de erros. TODA resposta de erro da API passa por aqui e sai no formato
 * { statusCode, error, message } (docs/convencoes-tecnicas.md).
 *
 * @Catch() sem argumentos = captura qualquer coisa, não só HttpException. Isso garante que
 * um erro inesperado (bug, banco fora do ar) nunca vaze stack trace ou texto do Prisma
 * para o app: vira um 500 com mensagem amigável, e o detalhe técnico fica só no log.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const resposta = ctx.getResponse<Response>();
    const requisicao = ctx.getRequest<Request>();

    const corpo = this.montarCorpo(exception);

    // 501 (funcionalidade ainda não disponível) é resposta planejada, não falha: não vai para o log de erro.
    if (corpo.statusCode >= 500 && corpo.statusCode !== HttpStatus.NOT_IMPLEMENTED) {
      // Contexto técnico sim (rota, tipo de erro, stack); corpo da requisição NÃO,
      // porque pode conter senha ou dado de saúde (regra de logs e privacidade).
      this.logger.error(
        `${requisicao.method} ${requisicao.originalUrl} → ${corpo.statusCode} (${this.nomeDoErro(exception)})`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    resposta.status(corpo.statusCode).json(corpo);
  }

  private montarCorpo(exception: unknown): RespostaErro {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const mensagemOriginal = this.extrairMensagem(exception.getResponse());
      // Em 5xx a mensagem é trocada pela genérica (pode conter detalhe técnico), exceto no 501,
      // que é lançado de propósito pelo nosso código com texto em português para o usuário.
      const ehFalhaDoServidor = statusCode >= 500 && statusCode !== HttpStatus.NOT_IMPLEMENTED;
      const message =
        ehFalhaDoServidor || !mensagemOriginal || ehMensagemTecnica(mensagemOriginal)
          ? mensagemPadrao(statusCode)
          : mensagemOriginal;
      return { statusCode, error: codigoDoErro(statusCode), message };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.traduzirErroPrisma(exception);
    }

    const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    return { statusCode, error: codigoDoErro(statusCode), message: mensagemPadrao(statusCode) };
  }

  /**
   * Rede de segurança para erros do Prisma que escaparem do Service.
   * O ideal é o Service checar antes (ex.: "CPF já cadastrado") e lançar a exceção
   * com mensagem específica; aqui só garantimos um status coerente se isso não acontecer.
   */
  private traduzirErroPrisma(erro: Prisma.PrismaClientKnownRequestError): RespostaErro {
    switch (erro.code) {
      case 'P2002': // violação de campo único (cpf, email, matricula...)
        return { statusCode: 409, error: codigoDoErro(409), message: 'Já existe um cadastro com esses dados.' };
      case 'P2025': // registro não encontrado em update/delete
        return { statusCode: 404, error: codigoDoErro(404), message: mensagemPadrao(404) };
      default: {
        const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        this.logger.error(`Erro do Prisma não tratado: ${erro.code}`);
        return { statusCode, error: codigoDoErro(statusCode), message: mensagemPadrao(statusCode) };
      }
    }
  }

  private extrairMensagem(resposta: string | object): string | undefined {
    if (typeof resposta === 'string') return resposta;
    const mensagem = (resposta as { message?: unknown }).message;
    if (Array.isArray(mensagem)) return mensagem.join(' ');
    return typeof mensagem === 'string' ? mensagem : undefined;
  }

  private nomeDoErro(exception: unknown): string {
    return exception instanceof Error ? exception.constructor.name : typeof exception;
  }
}

/** Ex.: 404 → "NOT_FOUND", 422 → "UNPROCESSABLE_ENTITY" (nomes do próprio enum HttpStatus). */
export function codigoDoErro(statusCode: number): string {
  return HttpStatus[statusCode] ?? 'ERROR';
}

/** Mensagem genérica em português, usada quando a exceção não trouxe uma mensagem própria. */
export function mensagemPadrao(statusCode: number): string {
  const mensagens: Record<number, string> = {
    400: 'Os dados enviados são inválidos.',
    401: 'Você precisa entrar na sua conta para continuar.',
    403: 'Você não tem permissão para realizar esta ação.',
    404: 'O recurso solicitado não foi encontrado.',
    409: 'Esta ação entra em conflito com dados já cadastrados.',
    413: 'O arquivo enviado é maior do que o permitido (máximo de 10 MB).',
    422: 'Não foi possível concluir a operação por uma regra do serviço.',
    429: 'Muitas tentativas seguidas. Aguarde um pouco e tente novamente.',
    501: 'Esta funcionalidade ainda não está disponível.',
    503: 'O serviço está temporariamente indisponível. Tente novamente em instantes.',
  };
  return mensagens[statusCode] ?? 'Ocorreu um erro inesperado. Tente novamente mais tarde.';
}

/**
 * Exceções lançadas pelo próprio Nest/Express (rota inexistente, JSON malformado, arquivo
 * grande demais) vêm com texto técnico em inglês. Nesses casos, trocamos pela mensagem padrão.
 * As exceções lançadas pelo nosso código já trazem mensagem em português e passam direto.
 */
function ehMensagemTecnica(mensagem: string): boolean {
  const padroesTecnicos = [
    /^Cannot (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) /,
    /JSON/,
    /Unexpected (token|end)/i,
    /request entity too large/i,
    // Mensagens do multer (leitura de upload): trocadas pela mensagem padrão do status.
    /^File too large$/,
    /^Unexpected field/,
    /^Too many (files|parts|fields)/,
    /^Multipart:/,
    /^(Bad Request|Unauthorized|Forbidden|Not Found|Conflict|Unprocessable Entity|Payload Too Large|Too Many Requests|Not Implemented|Service Unavailable)$/,
  ];
  return padroesTecnicos.some((padrao) => padrao.test(mensagem));
}
