import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { Resposta } from '../dto/resposta';

/** Padroniza as respostas de sucesso como { data, message? } ou { data, meta }. */
@Injectable()
export class RespostaInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((valor) => {
        // Download: a resposta é o próprio arquivo.
        if (valor instanceof StreamableFile) return valor;
        if (valor instanceof Resposta) {
          // Tira as chaves undefined.
          return Object.fromEntries(Object.entries(valor).filter(([, v]) => v !== undefined));
        }
        return { data: valor ?? null };
      }),
    );
  }
}
