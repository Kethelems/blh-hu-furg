import { ArgumentsHost, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CadastroInativoException, MENSAGEM_CADASTRO_INATIVO } from '../guards/jwt-auth.guard';
import { HttpExceptionFilter } from './http-exception.filter';

/** Monta um ArgumentsHost falso e devolve o que o filtro enviou na resposta. */
function executarFiltro(exception: unknown) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'GET', originalUrl: '/teste' }),
    }),
  } as unknown as ArgumentsHost;

  new HttpExceptionFilter().catch(exception, host);
  return { statusEnviado: status.mock.calls[0][0], corpo: json.mock.calls[0][0] };
}

describe('HttpExceptionFilter', () => {
  it('mantém a mensagem em português lançada pelo nosso código', () => {
    const { statusEnviado, corpo } = executarFiltro(new NotFoundException('Doadora não encontrada.'));
    expect(statusEnviado).toBe(404);
    expect(corpo).toEqual({ statusCode: 404, error: 'NOT_FOUND', message: 'Doadora não encontrada.' });
  });

  it('cadastro arquivado sai com o código fixo CADASTRO_INATIVO, que o app usa para encerrar a sessão', () => {
    const { corpo } = executarFiltro(new CadastroInativoException());
    expect(corpo).toEqual({ statusCode: 403, error: 'FORBIDDEN', message: MENSAGEM_CADASTRO_INATIVO, codigo: 'CADASTRO_INATIVO' });
  });

  it('usa 422 / UNPROCESSABLE_ENTITY para regra de negócio (ex.: RN01)', () => {
    const { corpo } = executarFiltro(new UnprocessableEntityException('Não há coleta neste bairro nesse dia.'));
    expect(corpo.statusCode).toBe(422);
    expect(corpo.error).toBe('UNPROCESSABLE_ENTITY');
  });

  it('troca texto técnico do framework por mensagem em português', () => {
    const { corpo } = executarFiltro(new NotFoundException('Cannot GET /rota-que-nao-existe'));
    expect(corpo.message).toBe('O recurso solicitado não foi encontrado.');
  });

  it('nunca expõe detalhe de erro inesperado (500)', () => {
    const { corpo } = executarFiltro(new Error('connection refused at 127.0.0.1:5432'));
    expect(corpo.statusCode).toBe(500);
    expect(corpo.error).toBe('INTERNAL_SERVER_ERROR');
    expect(corpo.message).not.toContain('5432');
  });

  it('converte violação de campo único do Prisma (P2002) em 409', () => {
    const erro = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'teste',
    });
    const { corpo } = executarFiltro(erro);
    expect(corpo).toEqual({
      statusCode: 409,
      error: 'CONFLICT',
      message: 'Já existe um cadastro com esses dados.',
    });
  });
});
