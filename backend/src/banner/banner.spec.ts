import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/** Banner de campanha (UC20): perfil, validação e "um banner ativo". Só o banco é simulado. */
describe('Banner de campanha (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;
  const prisma = {
    doadora: { findUnique: jest.fn() },
    bannerCampanha: { findFirst: jest.fn(), updateMany: jest.fn((a) => ({ op: 'desativar', ...a })), create: jest.fn((a) => ({ op: 'criar', ...a })) },
    $transaction: jest.fn(),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };
  const enviar = (metodo: string, rota: string, token: string, corpo?: unknown) =>
    fetch(`${url}${rota}`, { method: metodo, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });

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
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, statusCadastro: 'ativo' });
  });

  it('doadora vê o banner ativo', async () => {
    prisma.bannerCampanha.findFirst.mockResolvedValue({ id: 3, texto: 'Doe leite!', imagemUrl: null });
    const resposta = await enviar('GET', '/banner', tokenMaria);
    expect(resposta.status).toBe(200);
    expect((await resposta.json()).data).toEqual({ id: 3, texto: 'Doe leite!', imagemUrl: null });
    expect(prisma.bannerCampanha.findFirst.mock.calls[0][0].where).toEqual({ ativo: true });
  });

  it('403: doadora não publica nem retira banner', async () => {
    expect((await enviar('POST', '/banner', tokenMaria, { texto: 'Oi' })).status).toBe(403);
    expect((await enviar('PATCH', '/banner/desativar', tokenMaria)).status).toBe(403);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('publicar: desativa o anterior e cria o novo na mesma transação', async () => {
    prisma.$transaction.mockResolvedValue([{ count: 1 }, { id: 4, texto: 'Agosto Dourado', imagemUrl: 'https://exemplo.org/a.jpg' }]);
    const resposta = await enviar('POST', '/banner', tokenEquipe, { texto: '  Agosto Dourado  ', imagemUrl: 'https://exemplo.org/a.jpg' });
    expect(resposta.status).toBe(201);
    const [desativar, criar] = prisma.$transaction.mock.calls[0][0];
    expect(desativar).toMatchObject({ op: 'desativar', where: { ativo: true }, data: { ativo: false } });
    expect(criar).toMatchObject({ op: 'criar', data: { texto: 'Agosto Dourado', imagemUrl: 'https://exemplo.org/a.jpg', ativo: true } });
  });

  it('400: frase vazia ou link de imagem sem https', async () => {
    const semFrase = await enviar('POST', '/banner', tokenEquipe, { texto: '  ' });
    expect(semFrase.status).toBe(400);
    expect((await semFrase.json()).message).toBe('Escreva a frase da campanha.');
    const http = await enviar('POST', '/banner', tokenEquipe, { texto: 'Doe', imagemUrl: 'http://exemplo.org/a.jpg' });
    expect(http.status).toBe(400);
    expect((await http.json()).message).toBe('O link da imagem precisa começar com https://.');
  });

  it('desativar só marca ativo = false (não exclui)', async () => {
    prisma.bannerCampanha.updateMany.mockResolvedValueOnce({ count: 1 });
    const resposta = await enviar('PATCH', '/banner/desativar', tokenEquipe);
    expect(resposta.status).toBe(200);
    expect(prisma.bannerCampanha.updateMany).toHaveBeenCalledWith({ where: { ativo: true }, data: { ativo: false } });
  });
});
