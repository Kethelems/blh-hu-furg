import { ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { PrismaService } from '../prisma/prisma.service';
import { NotificacoesService } from './notificacoes.service';

const MARIA: UsuarioAutenticado = { id: 2, perfil: 'doadora' };
const EQUIPE: UsuarioAutenticado = { id: 1, perfil: 'equipe' };

const notificacaoDoBanco = (dados: Record<string, unknown> = {}) => ({
  id: 8,
  tipo: 'confirmacao',
  mensagem: 'Coleta de leite agendada para sexta-feira, 17/10, de manhã.',
  lida: false,
  dataEnvio: new Date('2026-10-11T12:00:00Z'),
  enviadaPor: null,
  ...dados,
});

function criarPrismaFalso() {
  return {
    doadora: { findMany: jest.fn() },
    notificacao: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn(), create: jest.fn(), createMany: jest.fn() },
  };
}

describe('NotificacoesService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let service: NotificacoesService;

  beforeEach(() => {
    prisma = criarPrismaFalso();
    service = new NotificacoesService(prisma as unknown as PrismaService);
  });

  it('notificar (automática): enviada_por fica null', async () => {
    await service.notificar(2, 'nova_mensagem', 'Você recebeu uma mensagem.');
    expect(prisma.notificacao.create).toHaveBeenCalledWith({ data: { doadoraId: 2, tipo: 'nova_mensagem', mensagem: 'Você recebeu uma mensagem.' } });
  });

  describe('listar', () => {
    beforeEach(() => {
      prisma.notificacao.findMany.mockResolvedValue([notificacaoDoBanco(), notificacaoDoBanco({ id: 9, tipo: 'manual', enviadaPor: 1 })]);
      prisma.notificacao.count.mockResolvedValue(2);
    });

    it('doadora vê só as dela, mesmo pedindo as de outra', async () => {
      await service.listar({ page: 1, pageSize: 20, doadoraId: 5 }, MARIA);
      expect(prisma.notificacao.findMany.mock.calls[0][0].where.doadoraId).toBe(2);
    });

    it('equipe filtra por doadora, tipo e lida', async () => {
      await service.listar({ page: 1, pageSize: 20, doadoraId: 5, tipo: 'confirmacao', lida: false }, EQUIPE);
      expect(prisma.notificacao.findMany.mock.calls[0][0].where).toEqual({ doadoraId: 5, tipo: 'confirmacao', lida: false });
    });

    it('não expõe o id de quem enviou, só se foi aviso manual da equipe', async () => {
      const { itens, total } = await service.listar({ page: 1, pageSize: 20 }, MARIA);
      expect(total).toBe(2);
      expect(itens[0]).not.toHaveProperty('enviadaPor');
      expect(itens.map((n) => n.enviadaPelaEquipe)).toEqual([false, true]);
    });
  });

  describe('marcarLida', () => {
    it('404 quando não existe', async () => {
      prisma.notificacao.findUnique.mockResolvedValue(null);
      await expect(service.marcarLida(8, MARIA)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('403 quando é de outra doadora, e não marca nada', async () => {
      prisma.notificacao.findUnique.mockResolvedValue({ doadoraId: 5 });
      await expect(service.marcarLida(8, MARIA)).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.notificacao.update).not.toHaveBeenCalled();
    });

    it('marca a da própria doadora', async () => {
      prisma.notificacao.findUnique.mockResolvedValue({ doadoraId: 2 });
      prisma.notificacao.update.mockResolvedValue(notificacaoDoBanco({ lida: true }));
      expect(await service.marcarLida(8, MARIA)).toMatchObject({ id: 8, lida: true });
      expect(prisma.notificacao.update.mock.calls[0][0]).toMatchObject({ where: { id: 8 }, data: { lida: true } });
    });
  });

  it('marcarTodasLidas: só as não lidas da própria doadora', async () => {
    prisma.notificacao.updateMany.mockResolvedValue({ count: 3 });
    expect(await service.marcarTodasLidas(MARIA)).toEqual({ marcadas: 3 });
    expect(prisma.notificacao.updateMany.mock.calls[0][0].where).toEqual({ doadoraId: 2, lida: false });
  });

  describe('enviarAviso (RF18: aviso para um grupo)', () => {
    it('cria uma notificação "manual" com enviada_por para cada doadora do grupo', async () => {
      prisma.doadora.findMany.mockResolvedValue([{ id: 2 }, { id: 4 }]);
      prisma.notificacao.createMany.mockResolvedValue({ count: 2 });

      const resultado = await service.enviarAviso({ grupo: 'aptas', mensagem: 'A rota vai atrasar.' }, EQUIPE);

      expect(resultado).toEqual({ enviadas: 2 });
      expect(prisma.notificacao.createMany.mock.calls[0][0].data).toEqual([
        { doadoraId: 2, tipo: 'manual', mensagem: 'A rota vai atrasar.', enviadaPor: 1 },
        { doadoraId: 4, tipo: 'manual', mensagem: 'A rota vai atrasar.', enviadaPor: 1 },
      ]);
      // Só ativas e aptas.
      expect(prisma.doadora.findMany.mock.calls[0][0].where).toMatchObject({ statusCadastro: 'ativo', statusAptidao: 'apta' });
    });

    it('coleta_no_dia com bairro: filtra pela coleta agendada na data e pelo bairro, sem exigir aptidão', async () => {
      prisma.doadora.findMany.mockResolvedValue([{ id: 2 }]);
      prisma.notificacao.createMany.mockResolvedValue({ count: 1 });

      await service.enviarAviso({ grupo: 'coleta_no_dia', data: '2026-10-16', bairro: 'Quinta', mensagem: 'Atraso.' }, EQUIPE);

      expect(prisma.doadora.findMany.mock.calls[0][0].where).toMatchObject({
        bairro: { contains: 'Quinta', mode: 'insensitive' },
        coletas: { some: { statusColeta: 'agendada', dataAgendada: new Date('2026-10-16T00:00:00Z') } },
      });
      // Quem tem visita agendada já passou pela regra de quem pode ter visita (inclui a liberada
      // com exames a atualizar); exigir "apta" aqui deixaria essa doadora sem o aviso.
      expect(prisma.doadora.findMany.mock.calls[0][0].where.statusAptidao).toBeUndefined();
    });

    it('422 quando ninguém está no grupo, sem criar nada', async () => {
      prisma.doadora.findMany.mockResolvedValue([]);
      await expect(service.enviarAviso({ grupo: 'aptas', mensagem: 'Oi' }, EQUIPE)).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(prisma.notificacao.createMany).not.toHaveBeenCalled();
    });
  });
});
