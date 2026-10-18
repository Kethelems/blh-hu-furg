import { PrismaService } from '../prisma/prisma.service';
import { NotificacoesService } from './notificacoes.service';
import { VencimentoExamesService } from './vencimento-exames.service';

// 11/10/2026, 9h em Rio Grande.
const AGORA = new Date('2026-10-11T12:00:00Z');
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('VencimentoExamesService (RF30)', () => {
  const prisma = {
    doadora: { findMany: jest.fn(), update: jest.fn((args) => ({ op: 'update', ...args })) },
    notificacao: { findFirst: jest.fn(), create: jest.fn((args) => ({ op: 'notificacao', ...args })) },
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops)),
  };
  const service = new VencimentoExamesService(prisma as unknown as PrismaService, new NotificacoesService(prisma as unknown as PrismaService));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.notificacao.findFirst.mockResolvedValue(null);
  });

  it('busca só doadoras ativas e aptas com validade até 15 dias à frente', async () => {
    prisma.doadora.findMany.mockResolvedValue([]);
    expect(await service.verificar(AGORA)).toEqual({ avisadas: 0, vencidas: 0 });
    expect(prisma.doadora.findMany.mock.calls[0][0].where).toEqual({ statusCadastro: 'ativo', statusAptidao: 'apta', dataValidadeExames: { lte: dia('2026-10-26') } });
  });

  it('vencida (hoje ou antes): volta para pendente e recebe exames_vencidos, na mesma transação; o cadastro não muda', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 2, dataValidadeExames: dia('2026-10-11') }]);

    expect(await service.verificar(AGORA)).toEqual({ avisadas: 0, vencidas: 1 });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.doadora.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { statusAptidao: 'pendente' } });
    expect(prisma.doadora.update.mock.calls[0][0].data).not.toHaveProperty('statusCadastro');
    expect(prisma.notificacao.create.mock.calls[0][0].data).toMatchObject({ doadoraId: 2, tipo: 'exames_vencidos' });
  });

  it('perto de vencer: avisa com a data, automática (sem enviada_por)', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 3, dataValidadeExames: dia('2026-10-20') }]);

    expect(await service.verificar(AGORA)).toEqual({ avisadas: 1, vencidas: 0 });

    const { data } = prisma.notificacao.create.mock.calls[0][0];
    expect(data).toMatchObject({ doadoraId: 3, tipo: 'exames_vencendo' });
    expect(data.mensagem).toMatch(/vencem em 20\/10/);
    expect(data).not.toHaveProperty('enviadaPor');
    expect(prisma.doadora.update).not.toHaveBeenCalled(); // ainda apta
  });

  it('não repete o aviso de vencimento da mesma validade', async () => {
    prisma.doadora.findMany.mockResolvedValue([{ id: 3, dataValidadeExames: dia('2026-10-20') }]);
    prisma.notificacao.findFirst.mockResolvedValue({ id: 99 });

    expect(await service.verificar(AGORA)).toEqual({ avisadas: 0, vencidas: 0 });
    expect(prisma.notificacao.create).not.toHaveBeenCalled();
  });

  it('executar não derruba a API quando o banco falha', async () => {
    prisma.doadora.findMany.mockRejectedValue(new Error('sem conexão'));
    const silenciar = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(service.executar()).resolves.toBeUndefined();
    silenciar.mockRestore();
  });
});
