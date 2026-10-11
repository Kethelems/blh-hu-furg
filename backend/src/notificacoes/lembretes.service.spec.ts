import { PrismaService } from '../prisma/prisma.service';
import { LembretesService, textoDoLembrete } from './lembretes.service';

// 11/10/2026 (domingo), 9h em Rio Grande (12h UTC).
const AGORA = new Date('2026-10-11T12:00:00Z');
const HOJE = new Date('2026-10-11T00:00:00Z');
const AMANHA = new Date('2026-10-12T00:00:00Z');

const coleta = (dados: Record<string, unknown> = {}) => ({
  doadoraId: 2,
  tipo: 'coleta_leite',
  dataAgendada: AMANHA,
  periodo: 'tarde',
  localColeta: 'domiciliar',
  postoSelecionado: null,
  ...dados,
});

describe('LembretesService (UC13: véspera e dia da coleta)', () => {
  const prisma = { coleta: { findMany: jest.fn() }, notificacao: { findMany: jest.fn(), createMany: jest.fn() } };
  const service = new LembretesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.notificacao.findMany.mockResolvedValue([]);
    prisma.notificacao.createMany.mockImplementation(async ({ data }) => ({ count: data.length }));
  });

  it('busca só coletas agendadas de hoje e amanhã, de cadastros ativos', async () => {
    prisma.coleta.findMany.mockResolvedValue([]);
    expect(await service.gerarLembretes(AGORA)).toBe(0);
    expect(prisma.coleta.findMany.mock.calls[0][0].where).toEqual({
      statusColeta: 'agendada',
      dataAgendada: { in: [HOJE, AMANHA] },
      doadora: { statusCadastro: 'ativo' },
    });
    expect(prisma.notificacao.createMany).not.toHaveBeenCalled();
  });

  it('coleta hoje gera lembrete_dia; amanhã, lembrete_vespera (automáticos, sem enviada_por)', async () => {
    prisma.coleta.findMany.mockResolvedValue([coleta({ doadoraId: 2, dataAgendada: HOJE }), coleta({ doadoraId: 4 })]);

    expect(await service.gerarLembretes(AGORA)).toBe(2);

    const { data } = prisma.notificacao.createMany.mock.calls[0][0];
    expect(data.map((n: { doadoraId: number; tipo: string }) => [n.doadoraId, n.tipo])).toEqual([
      [2, 'lembrete_dia'],
      [4, 'lembrete_vespera'],
    ]);
    expect(data[0]).not.toHaveProperty('enviadaPor');
  });

  it('rodar de novo no mesmo dia não repete o lembrete', async () => {
    prisma.coleta.findMany.mockResolvedValue([coleta({ doadoraId: 2 }), coleta({ doadoraId: 4 })]);
    prisma.notificacao.findMany.mockResolvedValue([{ doadoraId: 2, tipo: 'lembrete_vespera' }]);

    expect(await service.gerarLembretes(AGORA)).toBe(1);

    expect(prisma.notificacao.createMany.mock.calls[0][0].data).toEqual([expect.objectContaining({ doadoraId: 4 })]);
    // "Já enviado" = desde a meia-noite de Rio Grande (03:00 UTC).
    expect(prisma.notificacao.findMany.mock.calls[0][0].where.dataEnvio).toEqual({ gte: new Date('2026-10-11T03:00:00Z') });
  });

  it('duas visitas da mesma doadora no mesmo dia geram um lembrete só', async () => {
    prisma.coleta.findMany.mockResolvedValue([coleta(), coleta({ tipo: 'entrega_kit' })]);
    expect(await service.gerarLembretes(AGORA)).toBe(1);
  });

  it('nada a criar: não chama o banco para gravar', async () => {
    prisma.coleta.findMany.mockResolvedValue([coleta()]);
    prisma.notificacao.findMany.mockResolvedValue([{ doadoraId: 2, tipo: 'lembrete_vespera' }]);
    expect(await service.gerarLembretes(AGORA)).toBe(0);
    expect(prisma.notificacao.createMany).not.toHaveBeenCalled();
  });

  it('executar não derruba a API quando o banco falha', async () => {
    prisma.coleta.findMany.mockRejectedValue(new Error('sem conexão'));
    const silenciar = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(service.executar()).resolves.toBeUndefined();
    silenciar.mockRestore();
  });

  describe('textoDoLembrete', () => {
    it('coleta em casa, véspera', () => {
      expect(textoDoLembrete(coleta() as never, 'lembrete_vespera')).toBe(
        'Amanhã (segunda-feira, 12/10, à tarde) a equipe do BLH passa na sua casa para recolher o leite. Deixe os frascos no congelador até a equipe chegar.',
      );
    });

    it('entrega no posto, no dia', () => {
      const texto = textoDoLembrete(coleta({ dataAgendada: HOJE, periodo: null, localColeta: 'posto', postoSelecionado: 'hidroviaria' }) as never, 'lembrete_dia');
      expect(texto).toMatch(/^Hoje \(domingo, 11\/10\) é o dia de entregar o leite no posto Hidroviária/);
      expect(texto).toMatch(/caixa térmica com gelo reciclável/);
    });

    it('entrega do kit em casa', () => {
      expect(textoDoLembrete(coleta({ tipo: 'entrega_kit' }) as never, 'lembrete_vespera')).toMatch(/a equipe do BLH leva o seu kit de coleta\.$/);
    });
  });
});
