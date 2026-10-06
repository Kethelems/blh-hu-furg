import { BadRequestException, ParseIntPipe } from '@nestjs/common';

/** Converte o ":id" da URL em número, com mensagem de erro em português. */
export const IdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Identificador inválido na URL.'),
});
