import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { Resposta } from '../dto/resposta';

/**
 * Padroniza toda resposta de SUCESSO no formato { data, message? } / { data, meta }.
 * (Respostas de erro não passam por aqui, e sim pelo HttpExceptionFilter.)
 */
@Injectable()
export class RespostaInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((valor) => {
        // Download de arquivo: a resposta é o próprio arquivo, e não JSON. Passa sem embrulhar.
        if (valor instanceof StreamableFile) return valor;
        if (valor instanceof Resposta) {
          // Remove chaves undefined para não enviar "message": undefined / "meta": undefined.
          return Object.fromEntries(Object.entries(valor).filter(([, v]) => v !== undefined));
        }
        return { data: valor ?? null };
      }),
    );
  }
}
