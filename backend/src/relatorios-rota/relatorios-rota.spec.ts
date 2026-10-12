import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/** Relatório da rota (UC18): perfil, validação, coerência e sugestão do dia. Só o banco é simulado. */
describe('Relatório da rota (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const doBanco = {
    id: 1,
    data: new Date('2026-10-12T00:00:00Z'),
    placaVeiculo: 'ABC1D23',
    profissional1: 'Enf. Ana',
    profissional2: null,
    kmInicial: 45210,
    kmFinal: 45262,
    horaSaida: new Date('1970-01-01T13:30:00Z'),
    horaRetorno: new Date('1970-01-01T17:10:00Z'),
    temperaturaSaidaVeiculo: new Prisma.Decimal(4),
    temperaturaChegadaVeiculo: new Prisma.Decimal(6.5),
    totalVisitasEfetuadas: 6,
    volumeTotalLeiteMl: new Prisma.Decimal(1350),
    observacoes: null,
    caixasTermicas: [{ numero: 1, temperaturaSaida: new Prisma.Decimal(-2), temperaturaChegada: new Prisma.Decimal(1.5) }],
  };
  const valido = { data: '2026-10-09', profissional1: 'Enf. Ana', placaVeiculo: 'abc-1d23', kmInicial: 45210, kmFinal: 45262, horaSaida: '13:30', horaRetorno: '17:10', caixas: [{ numero: 1, temperaturaSaida: -2, temperaturaChegada: 1.5 }] };

  const prisma = {
    doadora: { findUnique: jest.fn() },
    registroColeta: { findMany: jest.fn() },
    relatorioRota: { create: jest.fn(), findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn() },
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
    prisma.relatorioRota.create.mockResolvedValue(doBanco);
  });

  it('403: doadora não acessa relatório da rota', async () => {
    expect((await enviar('POST', '/relatorios-rota', tokenMaria, valido)).status).toBe(403);
    expect((await enviar('GET', '/relatorios-rota', tokenMaria)).status).toBe(403);
    expect(prisma.relatorioRota.create).not.toHaveBeenCalled();
  });

  it('201: grava relatório e caixas numa operação só, com a placa normalizada', async () => {
    const resposta = await enviar('POST', '/relatorios-rota', tokenEquipe, valido);
    expect(resposta.status).toBe(201);
    const { data } = prisma.relatorioRota.create.mock.calls[0][0];
    expect(data).toMatchObject({ placaVeiculo: 'ABC1D23', profissional1: 'Enf. Ana', kmInicial: 45210, kmFinal: 45262 });
    expect(data.horaSaida).toEqual(new Date('1970-01-01T13:30:00Z'));
    expect(data.caixasTermicas).toEqual({ create: [{ numero: 1, temperaturaSaida: -2, temperaturaChegada: 1.5 }] });

    const corpo = (await resposta.json()).data;
    expect(corpo).toMatchObject({ data: '2026-10-12', horaSaida: '13:30', horaRetorno: '17:10', kmRodados: 52, volumeTotalLeiteMl: 1350 });
    expect(corpo.caixasTermicas).toEqual([{ numero: 1, temperaturaSaida: -2, temperaturaChegada: 1.5 }]);
  });

  it('400: km final menor que o inicial, ou retorno antes da saída', async () => {
    const km = await enviar('POST', '/relatorios-rota', tokenEquipe, { ...valido, kmFinal: 45000 });
    expect(km.status).toBe(400);
    expect((await km.json()).message).toBe('A quilometragem final não pode ser menor que a inicial.');

    const hora = await enviar('POST', '/relatorios-rota', tokenEquipe, { ...valido, horaRetorno: '09:00' });
    expect(hora.status).toBe(400);
    expect((await hora.json()).message).toBe('A hora de retorno não pode ser antes da hora de saída.');
    expect(prisma.relatorioRota.create).not.toHaveBeenCalled();
  });

  it('400: placa, hora, temperatura e data no futuro, com mensagens em português', async () => {
    for (const [campo, valor, mensagem] of [
      ['placaVeiculo', 'XX12', 'Placa inválida'],
      ['horaSaida', '25:00', 'Hora inválida'],
      ['data', '2999-01-01', 'não pode ser no futuro'],
    ] as const) {
      const resposta = await enviar('POST', '/relatorios-rota', tokenEquipe, { ...valido, [campo]: valor });
      expect(resposta.status).toBe(400);
      expect((await resposta.json()).message).toContain(mensagem);
    }
    const temp = await enviar('POST', '/relatorios-rota', tokenEquipe, { ...valido, caixas: [{ numero: 1, temperaturaSaida: 99 }] });
    expect(temp.status).toBe(400);
    expect((await temp.json()).message).toContain('no máximo 40 °C');
  });

  it('400: sem profissional', async () => {
    const { profissional1: _, ...semProfissional } = valido;
    const resposta = await enviar('POST', '/relatorios-rota', tokenEquipe, semProfissional);
    expect((await resposta.json()).message).toContain('Informe o profissional que fez a rota.');
  });

  it('sugestão do dia: visitas em casa realizadas e soma do volume, no intervalo do dia em Rio Grande', async () => {
    prisma.registroColeta.findMany.mockResolvedValue([{ volumeMl: new Prisma.Decimal(300) }, { volumeMl: null }, { volumeMl: new Prisma.Decimal(150.5) }]);
    const resposta = await enviar('GET', '/relatorios-rota/sugestao?data=2026-10-12', tokenEquipe);
    expect((await resposta.json()).data).toEqual({ data: '2026-10-12', totalVisitasEfetuadas: 3, volumeTotalLeiteMl: 450.5 });
    expect(prisma.registroColeta.findMany.mock.calls[0][0].where).toEqual({
      dataRealizada: { gte: new Date('2026-10-12T03:00:00Z'), lt: new Date('2026-10-13T03:00:00Z') },
      coleta: { statusColeta: 'realizada', localColeta: 'domiciliar' },
    });
  });
});
