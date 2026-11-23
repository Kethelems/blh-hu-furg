import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { cabecalhosDeSeguranca } from './seguranca';

@Controller()
class RotaDeTeste {
  @Get('teste')
  teste() {
    return { ok: true };
  }
}

/** Cabeçalhos de segurança (Helmet) que o main.ts aplica em todas as rotas. */
describe('cabecalhosDeSeguranca', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ controllers: [RotaDeTeste] }).compile();
    app = modulo.createNestApplication();
    app.use(cabecalhosDeSeguranca());
    await app.listen(0);
    url = await app.getUrl();
  });

  afterAll(() => app.close());

  it('protege contra clickjacking e adivinhação de tipo, e esconde o Express', async () => {
    const resposta = await fetch(`${url}/teste`);
    expect(resposta.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(resposta.headers.get('x-content-type-options')).toBe('nosniff');
    expect(resposta.headers.get('strict-transport-security')).toMatch(/max-age=/);
    expect(resposta.headers.get('x-powered-by')).toBeNull();
  });

  it('libera o site da equipe (outro endereço) a abrir os arquivos, e não quebra o Swagger', async () => {
    const resposta = await fetch(`${url}/teste`);
    expect(resposta.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(resposta.headers.get('content-security-policy')).toBeNull();
  });
});
