import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodificacaoService } from './geocodificacao.service';

/**
 * Integração das rotas /doadoras: sobe a API inteira (guards, pipes, filtro, interceptor)
 * e faz requisições HTTP reais. Banco e serviço de mapas são simulados.
 */
describe('Rotas /doadoras (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const doadora = {
    id: 2,
    cpf: '52998224725',
    matricula: null,
    nomeMae: null,
    prontuario: null,
    cns: null,
    corRaca: 'Parda',
    estadoCivil: null,
    escolaridade: null,
    profissao: null,
    naturalidade: null,
    dataNascimento: new Date('1995-04-20T00:00:00Z'),
    cep: '96200-000',
    endereco: 'Rua General Osório, 320',
    complemento: null,
    bairro: 'Centro',
    cidade: 'Rio Grande/RS',
    pontoReferencia: null,
    rendaFamiliar: null,
    aguaEncanada: true,
    redeEsgoto: true,
    possuiFreezer: true,
    energiaEletrica: true,
    distanciaKmBlh: null,
    jaDoouAntes: null,
    dataDoacaoAnterior: null,
    dataValidadeExames: null,
    statusAptidao: 'pendente',
    statusCadastro: 'ativo',
    usuario: { nome: 'Maria da Silva', email: 'maria@email.com', telefone: null },
  };

  const prisma = {
    usuario: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), create: jest.fn() },
    doadora: { findUnique: jest.fn(), update: jest.fn(), count: jest.fn(), findMany: jest.fn() },
    historicoSaude: { findUnique: jest.fn(), upsert: jest.fn() },
    lactente: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    $transaction: jest.fn((consultas: unknown[]) => Promise.all(consultas)),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  /** O JwtAuthGuard consulta só o statusCadastro; o Service consulta o cadastro completo. */
  function doadoraNoBanco(registro: typeof doadora | null) {
    prisma.doadora.findUnique.mockImplementation(async (args: { select?: Record<string, unknown> }) => {
      const ehConsultaDoGuard = args.select && Object.keys(args.select).join() === 'statusCadastro';
      return ehConsultaDoGuard ? { statusCadastro: 'ativo' } : registro;
    });
  }

  const requisitar = (metodo: string, rota: string, token?: string, corpo?: unknown) =>
    fetch(`${url}${rota}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(GeocodificacaoService)
      .useValue({ calcularDistanciaKm: jest.fn().mockResolvedValue(null) })
      .compile();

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
    doadoraNoBanco(doadora);
  });

  // --- Permissões (403) ---------------------------------------------------------------

  it.each([
    ['GET', '/doadoras'],
    ['POST', '/doadoras'],
    ['PATCH', '/doadoras/2/reativar'],
    // Só a equipe gera código de acesso, nem para o próprio cadastro (decisão de 2026-11-24).
    ['POST', '/doadoras/2/codigo-acesso'],
  ])('doadora em rota exclusiva da equipe (%s %s) → 403', async (metodo, rota) => {
    const resposta = await requisitar(metodo, rota, tokenMaria, metodo === 'GET' ? undefined : {});
    expect(resposta.status).toBe(403);
    expect((await resposta.json()).error).toBe('FORBIDDEN');
  });

  it('doadora pedindo o cadastro de outra → 403 com mensagem clara', async () => {
    const resposta = await requisitar('GET', '/doadoras/3', tokenMaria);
    expect(resposta.status).toBe(403);
    expect((await resposta.json()).message).toBe('Você só pode acessar o seu próprio cadastro.');
  });

  it('sem token → 401', async () => {
    expect((await requisitar('GET', '/doadoras/2')).status).toBe(401);
  });

  // --- Sucesso e formato ----------------------------------------------------------------

  it('equipe lista doadoras no formato paginado { data, meta }', async () => {
    prisma.doadora.count.mockResolvedValue(1);
    prisma.doadora.findMany.mockResolvedValue([
      { id: 2, cpf: '52998224725', matricula: null, bairro: 'Centro', cidade: 'Rio Grande/RS', distanciaKmBlh: null, statusAptidao: 'pendente', statusCadastro: 'ativo', usuario: { nome: 'Maria da Silva' }, coletas: [] },
    ]);

    const resposta = await requisitar('GET', '/doadoras?busca=maria&statusCadastro=ativo&page=1&pageSize=10', tokenEquipe);
    const corpo = await resposta.json();

    expect(resposta.status).toBe(200);
    expect(corpo.meta).toEqual({ total: 1, page: 1, pageSize: 10 });
    expect(corpo.data[0]).toMatchObject({ id: 2, nome: 'Maria da Silva', kitEntregue: false });
    expect(corpo.data[0]).not.toHaveProperty('coletas'); // só o resumo, não a lista de coletas
  });

  it('"aguardando kit" = ativas, aptas ou liberadas com exames a atualizar, sem entrega de kit realizada', async () => {
    prisma.doadora.count.mockResolvedValue(0);
    prisma.doadora.findMany.mockResolvedValue([]);

    const resposta = await requisitar('GET', '/doadoras?aguardandoKit=true', tokenEquipe);

    expect(resposta.status).toBe(200);
    expect(prisma.doadora.findMany.mock.calls.at(-1)[0].where).toMatchObject({
      AND: [{ OR: [{ statusAptidao: 'apta' }, { statusAptidao: 'pendente', coletaComExamesAAtualizar: true }] }],
      statusCadastro: 'ativo',
      coletas: { none: { tipo: 'entrega_kit', statusColeta: 'realizada' } },
    });
  });

  it('doadora consulta o próprio cadastro, sem dados de saúde na resposta', async () => {
    const resposta = await requisitar('GET', '/doadoras/2', tokenMaria);
    const corpo = await resposta.json();

    expect(resposta.status).toBe(200);
    expect(corpo.data).toMatchObject({ id: 2, dataNascimento: '1995-04-20', matricula: null });
    expect(corpo.data).not.toHaveProperty('historicoSaude');
  });

  it('equipe cadastra doadora presencialmente (UC08) → 201, sem senha', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.create.mockResolvedValue({ id: 2 });
    // 1ª consulta: CPF livre; 2ª: devolve a doadora recém-criada (token da equipe não consulta status).
    prisma.doadora.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(doadora);

    const resposta = await requisitar('POST', '/doadoras', tokenEquipe, {
      nome: 'Maria da Silva',
      email: 'maria@email.com',
      cpf: '529.982.247-25',
      dataNascimento: '1995-04-20',
      aguaEncanada: true,
      redeEsgoto: true,
      possuiFreezer: true,
      energiaEletrica: true,
      cep: '96200000',
      corRaca: 'Parda',
      historicoSaude: { tipoParto: 'cesarea', altura: 1.65 },
      lactentes: [{ nome: 'Helena', sexo: 'feminino' }],
    });

    expect(resposta.status).toBe(201);
    const data = prisma.usuario.create.mock.calls[0][0].data;
    expect(data.senhaHash).toBeNull();
    expect(data.doadora.create.cep).toBe('96200-000'); // CEP gravado no formato padrão
  });

  // --- Validação (400) ------------------------------------------------------------------

  it('ficha com CEP, cor/raça e dados do bebê inválidos → 400 listando os problemas em português', async () => {
    const resposta = await requisitar('POST', '/doadoras', tokenEquipe, {
      nome: 'Maria da Silva',
      email: 'maria@email.com',
      cpf: '52998224725',
      dataNascimento: '1995-04-20',
      aguaEncanada: true,
      redeEsgoto: true,
      possuiFreezer: true,
      energiaEletrica: true,
      cep: '123',
      corRaca: 'parda',
      historicoSaude: { altura: 165 },
      lactentes: [{ pesoNascer: 3250 }],
    });
    const corpo = await resposta.json();

    expect(resposta.status).toBe(400);
    expect(corpo.message).toContain('CEP válido');
    expect(corpo.message).toContain('Cor/raça inválida');
    expect(corpo.message).toContain('Confira a altura');
    expect(corpo.message).toContain('Confira o peso ao nascer');
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });

  it('id não numérico na URL → 400 em português', async () => {
    const resposta = await requisitar('GET', '/doadoras/abc', tokenEquipe);
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).message).toBe('Identificador inválido na URL.');
  });

  it('PATCH tentando mudar status, matrícula ou distância diretamente → 400 (campos não permitidos)', async () => {
    const resposta = await requisitar('PATCH', '/doadoras/2', tokenEquipe, {
      statusAptidao: 'apta',
      matricula: '0001',
      distanciaKmBlh: 1,
    });
    const corpo = await resposta.json();

    expect(resposta.status).toBe(400);
    expect(corpo.message).toContain('"statusAptidao" não é permitido');
    expect(corpo.message).toContain('"matricula" não é permitido');
    expect(prisma.doadora.update).not.toHaveBeenCalled();
  });

  // --- Regra de negócio (409 / 404) -----------------------------------------------------

  it('reativar cadastro que já está ativo → 409', async () => {
    const resposta = await requisitar('PATCH', '/doadoras/2/reativar', tokenEquipe);
    expect(resposta.status).toBe(409);
    expect((await resposta.json()).message).toBe('Este cadastro já está ativo.');
  });

  it('id inexistente → 404', async () => {
    doadoraNoBanco(null);
    const resposta = await requisitar('GET', '/doadoras/999', tokenEquipe);
    expect(resposta.status).toBe(404);
    expect((await resposta.json()).message).toBe('Doadora não encontrada.');
  });
});
