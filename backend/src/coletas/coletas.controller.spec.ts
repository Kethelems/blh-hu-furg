import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Integração das rotas de coletas: permissões por perfil, validação (400) e o formato do erro
 * da RN01 (422). Só o banco é simulado.
 */
describe('Rotas de coletas (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const prisma = {
    doadora: { findUnique: jest.fn() },
    coleta: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    notificacao: { create: jest.fn() },
    $transaction: jest.fn(),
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
    // O guard confere o status do cadastro da doadora; o Service, a aptidão e o endereço.
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, statusCadastro: 'ativo', statusAptidao: 'apta', endereco: 'Rua A, 1', complemento: null, bairro: 'Centro', cidade: 'Rio Grande/RS' });
  });

  it('403: doadora não pode agendar, cancelar nem registrar', async () => {
    for (const [metodo, rota] of [['PATCH', '/coletas/7/agendar'], ['PATCH', '/coletas/7/cancelar'], ['POST', '/coletas/7/registrar'], ['PATCH', '/registros-coleta/3/resultado']]) {
      const resposta = await enviar(metodo, rota, tokenMaria, {});
      expect(resposta.status).toBe(403);
    }
    expect(prisma.coleta.update).not.toHaveBeenCalled();
  });

  it('403: "pedir outra data" é só da doadora (a equipe usa "remarcar")', async () => {
    const resposta = await enviar('PATCH', '/coletas/7/pedir-outra-data', tokenEquipe);
    expect(resposta.status).toBe(403);
    expect(prisma.coleta.update).not.toHaveBeenCalled();
  });

  it('409 em português ao pedir outra data de coleta que não está agendada', async () => {
    prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'realizada' });
    const resposta = await enviar('PATCH', '/coletas/7/pedir-outra-data', tokenMaria);
    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ statusCode: 409, message: 'Esta visita não está agendada, então não dá para pedir outra data.' });
  });

  it('403: "informar disponibilidade" é só da doadora (a equipe usa "agendar visita")', async () => {
    const resposta = await enviar('POST', '/coletas', tokenEquipe, { localColeta: 'domiciliar', quantidadeFrascos: 2 });
    expect(resposta.status).toBe(403);
  });

  it('GET /coletas/rota: a doadora recebe a rota do bairro dela ("rota" não é lido como id)', async () => {
    const resposta = await enviar('GET', '/coletas/rota', tokenMaria);
    const corpo = await resposta.json();
    expect(resposta.status).toBe(200);
    expect(corpo.data.domiciliar).toMatchObject({ dias: [1, 3], periodo: 'tarde' });
  });

  it('400: posto obrigatório quando o local é posto, com mensagem em português', async () => {
    const resposta = await enviar('POST', '/coletas', tokenMaria, { localColeta: 'posto', quantidadeFrascos: 2 });
    const corpo = await resposta.json();
    expect(resposta.status).toBe(400);
    expect(corpo.message).toMatch(/Posto inválido/);
  });

  it('400: quantidade de frascos fora do limite', async () => {
    const resposta = await enviar('POST', '/coletas', tokenMaria, { localColeta: 'domiciliar', quantidadeFrascos: 0 });
    expect(resposta.status).toBe(400);
  });

  it('422 no formato padrão quando o agendamento viola a RN01 (Centro numa terça)', async () => {
    prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'solicitada', localColeta: 'domiciliar', postoSelecionado: null, bairro: 'Centro' });
    // Uma terça-feira daqui a algumas semanas (nunca no passado).
    const terca = new Date();
    terca.setUTCDate(terca.getUTCDate() + 14 + ((2 - terca.getUTCDay() + 7) % 7));

    const resposta = await enviar('PATCH', '/coletas/7/agendar', tokenEquipe, { dataAgendada: terca.toISOString().slice(0, 10), periodo: 'tarde' });
    const corpo = await resposta.json();

    expect(resposta.status).toBe(422);
    expect(corpo).toEqual({ statusCode: 422, error: 'UNPROCESSABLE_ENTITY', message: expect.stringMatching(/segunda ou quarta-feira à tarde/) });
    expect(prisma.coleta.update).not.toHaveBeenCalled();
  });

  it('400: data inexistente no agendamento (31/02)', async () => {
    const resposta = await enviar('PATCH', '/coletas/7/agendar', tokenEquipe, { dataAgendada: '2027-02-31', periodo: 'tarde' });
    expect(resposta.status).toBe(400);
  });
});
