import { PrismaService } from '../prisma/prisma.service';
import { NotificacoesService } from './notificacoes.service';
import { ValidadeLeiteService } from './validade-leite.service';

// 19/11/2026, 9h em Rio Grande.
const AGORA = new Date('2026-11-19T12:00:00Z');
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Validade de 15 dias do leite no frasco, com lembrete no 12º dia (decisão da autora em 2026-11-19). */
describe('ValidadeLeiteService', () => {
  const prisma = {
    doadora: { findMany: jest.fn() },
    notificacao: { findFirst: jest.fn(), create: jest.fn((args) => ({ op: 'notificacao', ...args })) },
  };
  const service = new ValidadeLeiteService(prisma as unknown as PrismaService, new NotificacoesService(prisma as unknown as PrismaService));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.notificacao.findFirst.mockResolvedValue(null);
  });

  it('busca só doadoras ativas cujo frasco começou há 12 dias ou mais', async () => {
    prisma.doadora.findMany.mockResolvedValue([]);
    expect(await service.verificar(AGORA)).toBe(0);
    expect(prisma.doadora.findMany.mock.calls[0][0].where).toEqual({ statusCadastro: 'ativo', dataInicioFrasco: { lte: dia('2026-11-07') } });
  });

  it('no 12º dia: avisa até quando o leite vale, automática (sem enviada_por)', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 2, dataInicioFrasco: dia('2026-11-07') }]);

    expect(await service.verificar(AGORA)).toBe(1);

    const { data } = prisma.notificacao.create.mock.calls[0][0];
    expect(data).toMatchObject({ doadoraId: 2, tipo: 'validade_leite' });
    expect(data.mensagem).toMatch(/desde 07\/11 vale até 22\/11/);
    expect(data).not.toHaveProperty('enviadaPor');
  });

  it('passou dos 15 dias: pede para falar com a equipe antes de entregar', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 2, dataInicioFrasco: dia('2026-11-01') }]);
    await service.verificar(AGORA);
    expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).toMatch(/já passou dos 15 dias/);
  });

  it('um aviso por frasco: se já avisou depois do início deste frasco, não repete', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 2, dataInicioFrasco: dia('2026-11-07') }]);
    prisma.notificacao.findFirst.mockResolvedValue({ id: 50 });

    expect(await service.verificar(AGORA)).toBe(0);
    expect(prisma.notificacao.findFirst.mock.calls[0][0].where).toEqual({ doadoraId: 2, tipo: 'validade_leite', dataEnvio: { gte: dia('2026-11-07') } });
    expect(prisma.notificacao.create).not.toHaveBeenCalled();
  });

  it('data corrigida depois de um aviso: o aviso antigo não vale para a data nova (decisão de 2026-11-23)', async () => {
    // Informou 01/11 por engano (aviso saiu em 13/11) e corrigiu para 07/11 no dia 14/11.
    const corrigidaEm = new Date('2026-11-14T13:00:00Z');
    prisma.doadora.findMany.mockResolvedValue([{ id: 2, dataInicioFrasco: dia('2026-11-07'), inicioFrascoInformadoEm: corrigidaEm }]);

    expect(await service.verificar(AGORA)).toBe(1);
    // Procura aviso só a partir da correção, então o de 13/11 não conta e o aviso sai de novo.
    expect(prisma.notificacao.findFirst.mock.calls[0][0].where.dataEnvio).toEqual({ gte: corrigidaEm });
    expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).toMatch(/desde 07\/11 vale até 22\/11/);
  });
});
