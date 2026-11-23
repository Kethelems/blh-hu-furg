import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CertificadosService } from './certificados.service';

const EQUIPE = { id: 1, perfil: 'equipe' as const };

describe('CertificadosService (UC21)', () => {
  const prisma = {
    doadora: { findUnique: jest.fn() },
    registroColeta: { aggregate: jest.fn(), findFirst: jest.fn() },
  };
  const service = new CertificadosService(prisma as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('404 para doadora que não existe', async () => {
    prisma.doadora.findUnique.mockResolvedValue(null);
    await expect(service.dados(99, EQUIPE)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('soma só coletas de leite realizadas e devolve o período, sem CPF nem saúde', async () => {
    prisma.doadora.findUnique.mockResolvedValue({ matricula: '0142', usuario: { nome: 'Maria Souza' } });
    prisma.registroColeta.aggregate.mockResolvedValue({ _sum: { volumeMl: new Prisma.Decimal(6100) }, _count: { _all: 11 } });
    prisma.registroColeta.findFirst
      .mockResolvedValueOnce({ dataRealizada: new Date('2026-03-10T15:00:00Z') })
      .mockResolvedValueOnce({ dataRealizada: new Date('2026-09-30T15:00:00Z') });

    const dados = await service.dados(2, EQUIPE);

    expect(dados).toMatchObject({ nome: 'Maria Souza', matricula: '0142', doacoes: 11, volumeTotalMl: 6100, primeiraDoacao: '2026-03-10', ultimaDoacao: '2026-09-30' });
    expect(Object.keys(dados).sort()).toEqual(['doacoes', 'emitidoEm', 'matricula', 'nome', 'primeiraDoacao', 'ultimaDoacao', 'volumeTotalMl']);
    expect(prisma.registroColeta.aggregate.mock.calls[0][0].where).toEqual({ coleta: { doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'realizada' } });
  });

  it('resumo: 404 para doadora que não existe; sem nome nem matrícula', async () => {
    prisma.doadora.findUnique.mockResolvedValueOnce(null);
    await expect(service.resumo(99, EQUIPE)).rejects.toBeInstanceOf(NotFoundException);

    prisma.doadora.findUnique.mockResolvedValue({ id: 2 });
    prisma.registroColeta.aggregate.mockResolvedValue({ _sum: { volumeMl: new Prisma.Decimal(450) }, _count: { _all: 2 } });
    prisma.registroColeta.findFirst.mockResolvedValue({ dataRealizada: new Date('2026-10-07T15:00:00Z') });
    expect(await service.resumo(2, EQUIPE)).toEqual({ doacoes: 2, volumeTotalMl: 450, primeiraDoacao: '2026-10-07', ultimaDoacao: '2026-10-07' });
  });

  it('resumo: a doadora só vê o dela (403 antes de consultar o banco)', async () => {
    await expect(service.resumo(3, { id: 2, perfil: 'doadora' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.doadora.findUnique).not.toHaveBeenCalled();
  });

  it('certificado: a doadora pode buscar o próprio (ao sair), mas não o de outra (403 antes do banco)', async () => {
    await expect(service.dados(3, { id: 2, perfil: 'doadora' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.doadora.findUnique).not.toHaveBeenCalled();

    prisma.doadora.findUnique.mockResolvedValue({ matricula: '0142', usuario: { nome: 'Maria Souza' } });
    prisma.registroColeta.aggregate.mockResolvedValue({ _sum: { volumeMl: new Prisma.Decimal(300) }, _count: { _all: 1 } });
    prisma.registroColeta.findFirst.mockResolvedValue({ dataRealizada: new Date('2026-10-07T15:00:00Z') });
    expect(await service.dados(2, { id: 2, perfil: 'doadora' })).toMatchObject({ nome: 'Maria Souza', volumeTotalMl: 300 });
  });

  it('sem doações: zeros e datas nulas (o app avisa em vez de emitir vazio)', async () => {
    prisma.doadora.findUnique.mockResolvedValue({ matricula: null, usuario: { nome: 'Ana' } });
    prisma.registroColeta.aggregate.mockResolvedValue({ _sum: { volumeMl: null }, _count: { _all: 0 } });
    prisma.registroColeta.findFirst.mockResolvedValue(null);
    expect(await service.dados(3, EQUIPE)).toMatchObject({ doacoes: 0, volumeTotalMl: 0, primeiraDoacao: null, ultimaDoacao: null });
  });
});
