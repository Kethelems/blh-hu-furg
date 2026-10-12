import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/** Cadastrar administrador (UC22): perfil, validação, duplicidade e senha só como hash. */
describe('Contas da equipe (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;
  const prisma = {
    doadora: { findUnique: jest.fn() },
    usuario: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn() },
    profissionalBlh: { findUnique: jest.fn() },
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };
  const novo = { nome: 'Enf. Ana Lima', email: ' Ana.Lima@FURG.br ', senha: 'senhaInicial123', cargo: 'Enfermeira' };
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
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.profissionalBlh.findUnique.mockResolvedValue(null);
    prisma.usuario.create.mockResolvedValue({ id: 9, nome: 'Enf. Ana Lima', email: 'ana.lima@furg.br', criadoEm: new Date('2026-10-12T12:00:00Z'), profissionalBlh: { cargo: 'Enfermeira', matricula: null } });
  });

  it('403: doadora não cria nem lista contas da equipe', async () => {
    expect((await enviar('POST', '/equipe/administradores', tokenMaria, novo)).status).toBe(403);
    expect((await enviar('GET', '/equipe/administradores', tokenMaria)).status).toBe(403);
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });

  it('201: cria usuário de equipe com a senha só como hash bcrypt, e não devolve a senha', async () => {
    const resposta = await enviar('POST', '/equipe/administradores', tokenEquipe, novo);
    expect(resposta.status).toBe(201);
    const { data } = prisma.usuario.create.mock.calls[0][0];
    expect(data).toMatchObject({ email: 'ana.lima@furg.br', tipo: 'equipe', profissionalBlh: { create: { cargo: 'Enfermeira', matricula: null } } });
    expect(data.senhaHash).not.toBe('senhaInicial123');
    await expect(bcrypt.compare('senhaInicial123', data.senhaHash)).resolves.toBe(true);
    const corpo = await resposta.json();
    expect(Object.keys(corpo.data)).not.toEqual(expect.arrayContaining(['senha']));
    expect(corpo.data).not.toHaveProperty('senhaHash');
    expect(corpo.data).toMatchObject({ id: 9, email: 'ana.lima@furg.br', cargo: 'Enfermeira' });
  });

  it('409: e-mail já usado (por doadora ou equipe)', async () => {
    prisma.usuario.findUnique.mockResolvedValue({ id: 2 });
    const resposta = await enviar('POST', '/equipe/administradores', tokenEquipe, novo);
    expect(resposta.status).toBe(409);
    expect((await resposta.json()).message).toBe('Este e-mail já tem uma conta no app.');
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });

  it('400: senha curta e e-mail inválido, em português', async () => {
    const resposta = await enviar('POST', '/equipe/administradores', tokenEquipe, { ...novo, email: 'ana', senha: '123' });
    expect(resposta.status).toBe(400);
    const { message } = await resposta.json();
    expect(message).toContain('Informe um e-mail válido.');
    expect(message).toContain('pelo menos 8 caracteres');
  });
});
