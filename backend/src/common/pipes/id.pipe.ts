import { BadRequestException, ParseIntPipe } from '@nestjs/common';

/**
 * Converte o ":id" da URL em número. O ParseIntPipe padrão responde em inglês
 * ("Validation failed (numeric string is expected)"); este responde em português.
 * Uso: @Param('id', IdPipe) id: number
 */
export const IdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Identificador inválido na URL.'),
});
