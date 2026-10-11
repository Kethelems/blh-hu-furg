import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/** Integração das rotas de indicadores e meta: perfil, validação (400) e formato. Só o banco é simulado. */
describe('Rotas de indicadores e meta (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const prisma = {
    doadora: { findUnique: jest.fn(), count: jest.fn() },
    registroColeta: { findMany: jest.fn() },
    metaMensal: { findUnique: jest.fn(), upsert: jest.fn() },
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  const enviar = (metodo: string, rota: string, token: string, corpo?: unknown) =>
    fetch(`${url}${rota}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(prisma).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(criarValidationPipe());
    await app.listen(0);
    url = await app.getUrl();
    const jwt = app.get(JwtService);
    tokenEquipe = await jwt.signAsync({ sub: 1, perfil: 'equipe' });
    tokenMaria = await jwt.signAsync({ sub: 2, perfil: 'doadora' });
  });

  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, statusCadastro: 'ativo' }); // guard da doadora
    prisma.doadora.count.mockResolvedValue(3);
    prisma.registroColeta.findMany.mockResolvedValue([]);
    prisma.metaMensal.findUnique.mockResolvedValue(null);
  });

  it('403: indicadores e configuração da meta são só da equipe', async () => {
    for (const [metodo, rota, corpo] of [
      ['GET', '/indicadores/resumo'],
      ['GET', '/indicadores/coletas?dataInicio=2026-10-01&dataFim=2026-10-31'],
      ['GET', '/metas/2026-10'],
      ['PUT', '/metas/2026-10', { litrosMeta: 100 }],
    ] as const) {
      expect((await enviar(metodo, rota, tokenMaria, corpo)).status).toBe(403);
    }
    expect(prisma.metaMensal.upsert).not.toHaveBeenCalled();
  });

  it('GET /metas/atual: a doadora vê a meta e o total do BLH', async () => {
    prisma.metaMensal.findUnique.mockResolvedValue({ litrosMeta: new Prisma.Decimal(100) });
    const resposta = await enviar('GET', '/metas/atual', tokenMaria);
    expect(resposta.status).toBe(200);
    expect((await resposta.json()).data).toMatchObject({ litrosMeta: 100, litrosCaptados: 0, percentualAtingido: 0 });
  });

  it('400: data inicial depois da final, no formato padrão de erro', async () => {
    const resposta = await enviar('GET', '/indicadores/coletas?dataInicio=2026-10-31&dataFim=2026-10-01', tokenEquipe);
    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toEqual({ statusCode: 400, error: 'BAD_REQUEST', message: 'A data inicial precisa ser igual ou anterior à data final.' });
  });

  it('400: período sem datas ou com data inválida', async () => {
    const semDatas = await enviar('GET', '/indicadores/coletas', tokenEquipe);
    expect(semDatas.status).toBe(400);
    expect((await semDatas.json()).message).toContain('Informe a data inicial do período.');

    const invalida = await enviar('GET', '/indicadores/coletas?dataInicio=2026-02-30&dataFim=2026-03-01', tokenEquipe);
    expect(invalida.status).toBe(400);
  });

  it('200 com zeros quando o período não tem coletas', async () => {
    const resposta = await enviar('GET', '/indicadores/coletas?dataInicio=2026-10-01&dataFim=2026-10-31', tokenEquipe);
    expect(resposta.status).toBe(200);
    expect((await resposta.json()).data).toMatchObject({ atendimentos: 0, volumeColetadoMl: 0, percentualDescartado: 0, porDia: [], porBairro: [] });
  });

  it('400: mês e meta inválidos', async () => {
    expect((await enviar('GET', '/indicadores/resumo?mes=2026-13', tokenEquipe)).status).toBe(400);
    const mesInvalido = await enviar('PUT', '/metas/outubro', tokenEquipe, { litrosMeta: 100 });
    expect(mesInvalido.status).toBe(400);
    expect((await mesInvalido.json()).message).toBe('Mês inválido. Use o formato AAAA-MM (ex.: 2026-10).');

    for (const litrosMeta of [0, -5, 10000, 'cem']) {
      expect((await enviar('PUT', '/metas/2026-10', tokenEquipe, { litrosMeta })).status).toBe(400);
    }
    expect(prisma.metaMensal.upsert).not.toHaveBeenCalled();
  });

  it('PUT /metas/:mes: salva e confirma com mensagem', async () => {
    prisma.metaMensal.upsert.mockResolvedValue({ mesReferencia: '2026-10', litrosMeta: new Prisma.Decimal(100) });
    const resposta = await enviar('PUT', '/metas/2026-10', tokenEquipe, { litrosMeta: 100 });
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ data: { mes: '2026-10', litrosMeta: 100 }, message: 'Meta salva. Ela já aparece para as doadoras.' });
  });
});
