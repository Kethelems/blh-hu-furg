import { BadRequestException, PipeTransform } from '@nestjs/common';
import { MAIOR_INTEIRO_DO_BANCO } from '../limites';

/**
 * Converte o ":id" da URL em número, com mensagem de erro em português. Só aceita inteiro
 * positivo que caiba na coluna do banco: um id gigante daria erro 500 na consulta.
 */
export const IdPipe: PipeTransform<string, number> = {
  transform(valor: string): number {
    const id = /^\d+$/.test(valor) ? Number(valor) : NaN;
    if (!Number.isSafeInteger(id) || id < 1 || id > MAIOR_INTEIRO_DO_BANCO) {
      throw new BadRequestException('Identificador inválido na URL.');
    }
    return id;
  },
};
