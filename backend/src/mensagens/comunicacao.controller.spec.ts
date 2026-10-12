import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Integração das rotas de comunicação (mensagens, notificações e orientações): permissões por
 * perfil, validação (400) e formato das respostas. Só o banco é simulado.
 */
describe('Rotas de comunicação (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const prisma = {
    doadora: { findUnique: jest.fn(), findMany: jest.fn() },
    profissionalBlh: { findFirst: jest.fn() },
    mensagem: { findMany: jest.fn(), create: jest.fn(), updateMany: jest.fn(), groupBy: jest.fn() },
    notificacao: { findMany: jest.fn(), count: jest.fn(), create: jest.fn(), createMany: jest.fn() },
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  const enviar = (metodo: string, rota: string, token?: string, corpo?: unknown) =>
    fetch(`${url}${rota}`, {
      method: metodo,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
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
    // O guard confere o status do cadastro; o Service, se a doadora existe.
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, statusCadastro: 'ativo' });
    prisma.profissionalBlh.findFirst.mockResolvedValue({ id: 1 });
  });

  it('GET /orientacoes é pública e cita a norma de cada seção', async () => {
    const resposta = await enviar('GET', '/orientacoes');
    expect(resposta.status).toBe(200);
    const { data } = await resposta.json();
    expect(data.secoes.length).toBeGreaterThan(0);
    for (const secao of data.secoes) {
      expect(secao.fonte).toMatch(/rBLH\/NT/);
      expect(secao.resumo).toEqual(expect.any(String));
      // Cada passo tem texto e ícone: o app desenha o guia a partir disso.
      for (const passo of secao.itens) expect(passo).toEqual({ texto: expect.any(String), icone: expect.stringMatching(/-outline$/) });
    }
  });

  it('POST mensagem: 201 com o conteúdo sem espaços nas pontas', async () => {
    prisma.mensagem.create.mockImplementation(async ({ data }) => ({ id: 1, remetente: data.remetente, conteudo: data.conteudo, lida: false, dataEnvio: new Date() }));
    const resposta = await enviar('POST', '/doadoras/2/mensagens', tokenMaria, { conteudo: '  Posso entregar na quarta?  ' });
    expect(resposta.status).toBe(201);
    expect((await resposta.json()).data).toMatchObject({ remetente: 'doadora', conteudo: 'Posso entregar na quarta?' });
  });

  it('400: mensagem vazia ou só com espaços, sem gravar', async () => {
    for (const corpo of [{}, { conteudo: '' }, { conteudo: '    ' }]) {
      const resposta = await enviar('POST', '/doadoras/2/mensagens', tokenMaria, corpo);
      expect(resposta.status).toBe(400);
      expect(await resposta.json()).toEqual({ statusCode: 400, error: 'BAD_REQUEST', message: 'Escreva a mensagem antes de enviar.' });
    }
    expect(prisma.mensagem.create).not.toHaveBeenCalled();
  });

  it('403: doadora não lê nem escreve na conversa de outra', async () => {
    expect((await enviar('GET', '/doadoras/5/mensagens', tokenMaria)).status).toBe(403);
    expect((await enviar('POST', '/doadoras/5/mensagens', tokenMaria, { conteudo: 'oi' })).status).toBe(403);
    expect(prisma.mensagem.create).not.toHaveBeenCalled();
  });

  it('404: conversa de doadora que não existe', async () => {
    prisma.doadora.findUnique.mockResolvedValue(null);
    const resposta = await enviar('GET', '/doadoras/99/mensagens', tokenEquipe);
    expect(resposta.status).toBe(404);
    expect(await resposta.json()).toMatchObject({ error: 'NOT_FOUND', message: 'Doadora não encontrada.' });
  });

  it('403: rotas só da equipe (caixa de entrada, contador, modelos, aviso em grupo)', async () => {
    for (const [metodo, rota] of [['GET', '/mensagens/conversas'], ['GET', '/mensagens/nao-lidas'], ['GET', '/mensagens/modelos'], ['POST', '/notificacoes/grupo']]) {
      expect((await enviar(metodo, rota, tokenMaria, metodo === 'POST' ? { grupo: 'aptas', mensagem: 'oi' } : undefined)).status).toBe(403);
    }
    expect(prisma.notificacao.createMany).not.toHaveBeenCalled();
  });

  it('403: marcar notificação como lida é só da doadora', async () => {
    expect((await enviar('PATCH', '/notificacoes/8/marcar-lida', tokenEquipe)).status).toBe(403);
  });

  it('400: tipo de notificação fora do enum', async () => {
    const resposta = await enviar('GET', '/notificacoes?tipo=reprovacao', tokenMaria);
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).message).toMatch(/^Tipo de notificação inválido/);
  });

  it('GET /notificacoes da doadora: paginado, com o total', async () => {
    prisma.notificacao.findMany.mockResolvedValue([]);
    prisma.notificacao.count.mockResolvedValue(3);
    const resposta = await enviar('GET', '/notificacoes?lida=false&pageSize=1', tokenMaria);
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ data: [], meta: { total: 3, page: 1, pageSize: 1 } });
  });

  it('400: aviso para coleta_no_dia sem data, ou vazio', async () => {
    expect((await enviar('POST', '/notificacoes/grupo', tokenEquipe, { grupo: 'coleta_no_dia', mensagem: 'Atraso' })).status).toBe(400);
    expect((await enviar('POST', '/notificacoes/grupo', tokenEquipe, { grupo: 'aptas', mensagem: ' ' })).status).toBe(400);
    expect(prisma.notificacao.createMany).not.toHaveBeenCalled();
  });

  it('aviso em grupo: 201 com a mensagem de quantas receberam', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 2 }, { id: 4 }]);
    prisma.notificacao.createMany.mockResolvedValue({ count: 2 });
    const resposta = await enviar('POST', '/notificacoes/grupo', tokenEquipe, { grupo: 'aptas', mensagem: 'A rota vai atrasar.' });
    expect(resposta.status).toBe(201);
    expect(await resposta.json()).toEqual({ data: { enviadas: 2 }, message: 'Aviso enviado para 2 doadoras.' });
  });
});
