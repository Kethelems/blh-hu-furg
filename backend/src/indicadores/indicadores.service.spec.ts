import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IndicadoresService } from './indicadores.service';

/** Registro no formato do select do Service (decimais vêm como Prisma.Decimal). */
const registro = (dados: Record<string, unknown> = {}) => ({
  dataRealizada: new Date('2026-10-05T15:00:00Z'), // meio-dia em Rio Grande
  volumeMl: new Prisma.Decimal(300),
  volumeDescartadoMl: null,
  resultadoLaboratorio: 'aproveitado',
  coleta: { tipo: 'coleta_leite', bairro: 'Centro' },
  ...dados,
});

describe('IndicadoresService', () => {
  const prisma = {
    doadora: { count: jest.fn() },
    registroColeta: { findMany: jest.fn() },
    metaMensal: { findUnique: jest.fn(), upsert: jest.fn() },
  };
  const service = new IndicadoresService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.registroColeta.findMany.mockResolvedValue([]);
    prisma.metaMensal.findUnique.mockResolvedValue(null);
    prisma.doadora.count.mockResolvedValue(0);
  });

  describe('coletas (relatório do período)', () => {
    it('400 quando a data inicial é depois da final, sem consultar o banco', async () => {
      await expect(service.coletas({ dataInicio: '2026-10-10', dataFim: '2026-10-01' })).rejects.toThrow(BadRequestException);
      expect(prisma.registroColeta.findMany).not.toHaveBeenCalled();
    });

    it('400 para período de mais de 1 ano', async () => {
      await expect(service.coletas({ dataInicio: '2025-01-01', dataFim: '2026-10-01' })).rejects.toThrow('no máximo 1 ano');
    });

    it('busca só coletas realizadas no período, de meia-noite a meia-noite em Rio Grande, com os filtros', async () => {
      await service.coletas({ dataInicio: '2026-10-01', dataFim: '2026-10-31', bairro: 'Centro', cidade: 'Pelotas' });

      expect(prisma.registroColeta.findMany.mock.calls[0][0].where).toEqual({
        dataRealizada: { gte: new Date('2026-10-01T03:00:00Z'), lt: new Date('2026-11-01T03:00:00Z') },
        coleta: {
          statusColeta: 'realizada',
          bairro: { contains: 'Centro', mode: 'insensitive' },
          doadora: { cidade: { contains: 'Pelotas', mode: 'insensitive' } },
        },
      });
    });

    it('período sem coletas: zeros, não erro', async () => {
      const r = await service.coletas({ dataInicio: '2026-10-01', dataFim: '2026-10-01' });
      expect(r).toMatchObject({ dataInicio: '2026-10-01', dataFim: '2026-10-01', atendimentos: 0, volumeColetadoMl: 0, porDia: [] });
    });

    it('converte os decimais do banco e agrupa pelo dia de Rio Grande', async () => {
      // 23h30 de 05/10 em Rio Grande já é 06/10 em UTC: precisa contar no dia 05.
      prisma.registroColeta.findMany.mockResolvedValue([registro({ dataRealizada: new Date('2026-10-06T02:30:00Z'), volumeMl: new Prisma.Decimal(150.5) })]);
      const r = await service.coletas({ dataInicio: '2026-10-01', dataFim: '2026-10-31' });
      expect(r.porDia).toEqual([{ data: '2026-10-05', volumeMl: 150.5 }]);
    });
  });

  describe('resumo do mês', () => {
    it('doadoras ativas, litros do mês e percentual da meta', async () => {
      prisma.doadora.count.mockResolvedValue(27);
      prisma.registroColeta.findMany.mockResolvedValue([registro({ volumeMl: new Prisma.Decimal(40_000) }), registro({ volumeMl: new Prisma.Decimal(22_000) })]);
      prisma.metaMensal.findUnique.mockResolvedValue({ litrosMeta: new Prisma.Decimal(100) });

      const r = await service.resumo('2026-02');

      expect(r).toMatchObject({ mes: '2026-02', doadorasAtivas: 27, atendimentos: 2, volumeColetadoMl: 62_000, meta: { litros: 100, percentualAtingido: 62 } });
      expect(prisma.doadora.count).toHaveBeenCalledWith({ where: { statusCadastro: 'ativo' } });
      // Fevereiro de 2026 tem 28 dias: vai até a meia-noite de 01/03.
      expect(prisma.registroColeta.findMany.mock.calls[0][0].where.dataRealizada).toEqual({ gte: new Date('2026-02-01T03:00:00Z'), lt: new Date('2026-03-01T03:00:00Z') });
    });

    it('sem meta no mês: meta null, o resto funciona', async () => {
      const r = await service.resumo('2026-10');
      expect(r.meta).toEqual({ litros: null, percentualAtingido: null });
    });
  });

  it('metaAtual (doadora): só meta e total do BLH, em litros', async () => {
    prisma.registroColeta.findMany.mockResolvedValue([registro({ volumeMl: new Prisma.Decimal(62_345) })]);
    prisma.metaMensal.findUnique.mockResolvedValue({ litrosMeta: new Prisma.Decimal(100) });

    const r = await service.metaAtual();

    expect(Object.keys(r).sort()).toEqual(['litrosCaptados', 'litrosMeta', 'mes', 'percentualAtingido']);
    expect(r).toMatchObject({ litrosMeta: 100, litrosCaptados: 62.35, percentualAtingido: 62.3 });
  });

  it('definirMeta: upsert pelo mês (uma meta por mês)', async () => {
    prisma.metaMensal.upsert.mockResolvedValue({ mesReferencia: '2026-10', litrosMeta: new Prisma.Decimal(85.5) });
    expect(await service.definirMeta('2026-10', 85.5)).toEqual({ mes: '2026-10', litrosMeta: 85.5 });
    expect(prisma.metaMensal.upsert).toHaveBeenCalledWith({
      where: { mesReferencia: '2026-10' },
      create: { mesReferencia: '2026-10', litrosMeta: 85.5 },
      update: { litrosMeta: 85.5 },
    });
  });
});
