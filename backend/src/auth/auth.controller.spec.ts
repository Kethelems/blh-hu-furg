import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { GeocodificacaoService } from '../doadoras/geocodificacao.service';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleService, MENSAGEM_GOOGLE_INVALIDO } from './google.service';

/**
 * Integração: sobe a API (guards, filtro, interceptor e ValidationPipe) numa porta livre e faz
 * requisições HTTP reais. Só o banco é simulado.
 */
describe('Rotas /auth (integração)', () => {
  let app: INestApplication;
  let url: string;
  const google = { verificar: jest.fn() };
  const prisma = {
    usuario: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), create: jest.fn(), updateMany: jest.fn(), update: jest.fn() },
    doadora: { findUnique: jest.fn(), updateMany: jest.fn() },
    // Transação interativa (primeiro acesso): roda com o próprio prisma falso.
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown): Promise<unknown> => fn(prisma)),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  const doadora = {
    id: 1,
    nome: 'Maria da Silva',
    email: 'maria@email.com',
    telefone: null,
    doadora: { cpf: '52998224725', matricula: null, statusCadastro: 'ativo', statusAptidao: 'pendente' },
    profissionalBlh: null,
  };

  const cadastroValido = {
    nome: 'Maria da Silva',
    email: 'maria@email.com',
    senha: 'senhaSegura123',
    cpf: '529.982.247-25',
    dataNascimento: '1995-04-20',
    aguaEncanada: true,
    redeEsgoto: true,
    possuiFreezer: true,
    energiaEletrica: true,
  };

  const post = (rota: string, corpo: unknown, cabecalhos: Record<string, string> = {}) =>
    fetch(`${url}${rota}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabecalhos },
      body: JSON.stringify(corpo),
    });

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      // Sem chamadas reais ao serviço de mapas durante os testes.
      .overrideProvider(GeocodificacaoService)
      .useValue({ calcularDistanciaKm: jest.fn().mockResolvedValue(null) })
      // Nem o Google: o token é conferido por um serviço falso.
      .overrideProvider(GoogleService)
      .useValue(google)
      .compile();

    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(criarValidationPipe()); // igual ao main.ts
    // Como no Render (ATRAS_DE_PROXY): o IP vem do cabeçalho X-Forwarded-For, que quem faz a
    // requisição consegue forjar. Sem o cabeçalho, continua sendo o IP da conexão.
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    await app.listen(0); // porta 0 = o sistema escolhe uma porta livre
    url = await app.getUrl();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());

  it('cadastro válido → 201 com { data: { token, usuario }, message }', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.doadora.findUnique.mockResolvedValue(null);
    prisma.usuario.create.mockResolvedValue({ id: 1 });
    prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadora);

    const resposta = await post('/auth/cadastro', cadastroValido);
    const corpo = await resposta.json();

    expect(resposta.status).toBe(201);
    expect(corpo.data.token).toEqual(expect.any(String));
    expect(corpo.data.usuario).toMatchObject({ perfil: 'doadora', doadora: { matricula: null } });
    expect(corpo.message).toContain('matrícula');
    // O CPF chega com pontuação e é gravado só com dígitos.
    expect(prisma.usuario.create.mock.calls[0][0].data.doadora.create.cpf).toBe('52998224725');
  });

  it('cadastro com CPF inválido e senha curta → 400 no formato padrão, em português', async () => {
    const resposta = await post('/auth/cadastro', { ...cadastroValido, cpf: '123.456.789-00', senha: '123' });
    const corpo = await resposta.json();

    expect(resposta.status).toBe(400);
    expect(corpo).toEqual({ statusCode: 400, error: 'BAD_REQUEST', message: expect.stringContaining('CPF válido') });
    expect(corpo.message).toContain('pelo menos 8 caracteres');
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });

  it('cadastro tentando se dar perfil de equipe ou matrícula → 400 (campo não permitido)', async () => {
    const resposta = await post('/auth/cadastro', { ...cadastroValido, tipo: 'equipe', matricula: '123' });
    const corpo = await resposta.json();

    expect(resposta.status).toBe(400);
    expect(corpo.message).toContain('"tipo" não é permitido');
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });

  it('cadastro com CPF já existente → 409', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.doadora.findUnique.mockResolvedValue({ id: 5 });

    const resposta = await post('/auth/cadastro', cadastroValido);

    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toEqual({ statusCode: 409, error: 'CONFLICT', message: 'Este CPF já está cadastrado.' });
  });

  it('login com senha errada → 401 genérico', async () => {
    prisma.usuario.findUnique.mockResolvedValue({ ...doadora, senhaHash: await bcrypt.hash('outraSenha', 4) });

    const resposta = await post('/auth/login', { emailOuCpf: 'maria@email.com', senha: 'senhaSegura123' });

    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toEqual({
      statusCode: 401,
      error: 'UNAUTHORIZED',
      message: 'E-mail/CPF ou senha incorretos.',
    });
  });

  it('login sem senha → 400', async () => {
    const resposta = await post('/auth/login', { emailOuCpf: 'maria@email.com' });
    expect(resposta.status).toBe(400);
  });

  it('login válido → 200 com token, e GET /auth/me com esse token devolve o perfil', async () => {
    prisma.usuario.findUnique.mockResolvedValue({ ...doadora, senhaHash: await bcrypt.hash('senhaSegura123', 4) });

    const login = await post('/auth/login', { emailOuCpf: 'maria@email.com', senha: 'senhaSegura123' });
    const { data } = await login.json();
    expect(login.status).toBe(200);

    prisma.usuario.findUnique.mockResolvedValue(doadora);
    prisma.doadora.findUnique.mockResolvedValue({ statusCadastro: 'ativo' }); // consulta do JwtAuthGuard
    const me = await fetch(`${url}/auth/me`, { headers: { Authorization: `Bearer ${data.token}` } });
    const corpo = await me.json();

    expect(me.status).toBe(200);
    expect(corpo.data).toMatchObject({ id: 1, perfil: 'doadora', email: 'maria@email.com' });
    expect(corpo.data).not.toHaveProperty('senhaHash');
  });

  it('sessão aberta e depois o cadastro é arquivado → GET /auth/me responde 403', async () => {
    prisma.usuario.findUnique.mockResolvedValue({ ...doadora, senhaHash: await bcrypt.hash('senhaSegura123', 4) });
    const login = await post('/auth/login', { emailOuCpf: 'maria@email.com', senha: 'senhaSegura123' });
    const { data } = await login.json();
    expect(login.status).toBe(200);

    // A equipe arquiva o cadastro enquanto o token ainda é válido.
    prisma.doadora.findUnique.mockResolvedValue({ statusCadastro: 'arquivado' });
    const me = await fetch(`${url}/auth/me`, { headers: { Authorization: `Bearer ${data.token}` } });

    expect(me.status).toBe(403);
    expect((await me.json()).message).toContain('cadastro está inativo');
  });

  it('11ª tentativa de login seguida na mesma conta → 429; outra conta no mesmo IP continua liberada', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    const tentar = (conta: string) => post('/auth/login', { emailOuCpf: conta, senha: 'chute12345' });

    for (let i = 0; i < 10; i++) {
      expect((await tentar('alvo@email.com')).status).toBe(401);
    }
    const bloqueada = await tentar('ALVO@email.com'); // maiúsculas contam como a mesma conta
    expect(bloqueada.status).toBe(429);
    expect(await bloqueada.json()).toEqual({
      statusCode: 429,
      error: 'TOO_MANY_REQUESTS',
      message: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
    });

    expect((await tentar('outra.pessoa@email.com')).status).toBe(401);
  });

  it('muitas contas diferentes a partir do mesmo IP: o limite por IP barra (máx. 30 por minuto)', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    // Cada conta é tentada uma vez só, então quem barra é o limite por IP (que também soma as
    // tentativas de login dos testes anteriores, feitas do mesmo IP).
    let tentativas = 0;
    let status = 401;
    while (status === 401 && tentativas < 40) {
      tentativas += 1;
      status = (await post('/auth/login', { emailOuCpf: `pessoa${tentativas}@email.com`, senha: 'senha123456' })).status;
    }
    expect(status).toBe(429);
    expect(tentativas).toBeLessThanOrEqual(31);
  });

  it('IP forjado a cada tentativa não burla o limite por conta: 11ª no mesmo e-mail → 429', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    const tentar = (n: number) =>
      post('/auth/login', { emailOuCpf: 'troca.ip@email.com', senha: 'chute12345' }, { 'X-Forwarded-For': `203.0.113.${n}` });

    // Cada tentativa parece vir de um IP diferente: os limites por IP não somam nada.
    for (let n = 1; n <= 10; n++) expect((await tentar(n)).status).toBe(401);
    expect((await tentar(11)).status).toBe(429);
  });

  it('primeiro acesso com IP forjado: 6ª tentativa no mesmo CPF → 429 (5 por hora)', async () => {
    prisma.doadora.findUnique.mockResolvedValue(null);
    const tentar = (n: number) =>
      post('/auth/primeiro-acesso', { cpf: '529.982.247-25', codigo: '000000', senha: 'minhaSenha123' }, { 'X-Forwarded-For': `198.51.100.${n}` });

    for (let n = 1; n <= 5; n++) expect((await tentar(n)).status).toBe(401);
    expect((await tentar(6)).status).toBe(429);
  });

  it('GET /auth/me sem token → 401', async () => {
    const resposta = await fetch(`${url}/auth/me`);
    expect(resposta.status).toBe(401);
    expect((await resposta.json()).error).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me com token inválido → 401', async () => {
    const resposta = await fetch(`${url}/auth/me`, { headers: { Authorization: 'Bearer abc.def.ghi' } });
    expect(resposta.status).toBe(401);
  });

  it('primeiro acesso com o código (espaço no meio é aceito) → 200 com token; dados inválidos → 400; 6ª tentativa no mesmo CPF → 429', async () => {
    prisma.doadora.findUnique.mockResolvedValue({
      id: 1,
      statusCadastro: 'ativo',
      codigoAcessoHash: await bcrypt.hash('483920', 4),
      codigoAcessoExpiraEm: new Date(Date.now() + 60 * 60 * 1000),
      usuario: { googleSub: null },
    });
    prisma.doadora.updateMany.mockResolvedValue({ count: 1 });
    prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadora);
    // O beforeEach zera os mocks: a transação interativa volta a rodar com o próprio prisma falso.
    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prisma));

    const ok = await post('/auth/primeiro-acesso', { cpf: '111.444.777-35', codigo: '483 920', senha: 'minhaSenha123' });
    expect(ok.status).toBe(200);
    expect((await ok.json()).data.token).toEqual(expect.any(String));

    const invalido = await post('/auth/primeiro-acesso', { cpf: '123', codigo: '12ab', senha: '1' });
    const corpo = await invalido.json();
    expect(invalido.status).toBe(400);
    expect(corpo.message).toContain('CPF válido');
    expect(corpo.message).toContain('pelo menos 8 caracteres');
    expect(corpo.message).toContain('código de 6 números');

    // Limite de tentativas por IP + CPF (a 1ª chamada acima já contou para este CPF).
    prisma.doadora.findUnique.mockResolvedValue(null);
    const tentar = () => post('/auth/primeiro-acesso', { cpf: '111.444.777-35', codigo: '000000', senha: 'minhaSenha123' });
    for (let n = 0; n < 4; n++) expect((await tentar()).status).toBe(401);
    expect((await tentar()).status).toBe(429);
  });

  it('POST /auth/google: 400 sem token; 401 com token recusado pelo Google, no formato padrão', async () => {
    const semToken = await post('/auth/google', {});
    expect(semToken.status).toBe(400);
    expect((await semToken.json()).message).toBe('Token do Google ausente. Tente entrar de novo.');

    google.verificar.mockRejectedValueOnce(new UnauthorizedException(MENSAGEM_GOOGLE_INVALIDO));
    const recusado = await post('/auth/google', { idToken: 'falso' });
    expect(recusado.status).toBe(401);
    expect(await recusado.json()).toEqual({ statusCode: 401, error: 'UNAUTHORIZED', message: MENSAGEM_GOOGLE_INVALIDO });
  });

  it('POST /auth/cadastro com googleIdToken dispensa a senha; sem token, a senha continua obrigatória', async () => {
    const { senha: _semSenha, ...semSenha } = cadastroValido;
    const semNada = await post('/auth/cadastro', semSenha);
    expect(semNada.status).toBe(400);
    expect((await semNada.json()).message).toContain('Informe uma senha.');

    google.verificar.mockResolvedValue({ email: 'maria@email.com', nome: 'Maria da Silva' });
    prisma.usuario.findUnique.mockResolvedValue(null); // e-mail livre
    prisma.doadora.findUnique.mockResolvedValue(null); // CPF livre
    prisma.usuario.create.mockResolvedValue({ id: 1 });
    prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadora);
    const comGoogle = await post('/auth/cadastro', { ...semSenha, googleIdToken: 'token-do-google' });
    expect(comGoogle.status).toBe(201);
    expect(prisma.usuario.create.mock.calls.at(-1)[0].data.senhaHash).toBeNull();
  });
});
