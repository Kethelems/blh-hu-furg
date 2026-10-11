import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { MensagensService } from './mensagens.service';

const MARIA: UsuarioAutenticado = { id: 2, perfil: 'doadora' };
const EQUIPE: UsuarioAutenticado = { id: 1, perfil: 'equipe' };

const mensagemDoBanco = (dados: Record<string, unknown> = {}) => ({
  id: 10,
  remetente: 'doadora',
  conteudo: 'Bom dia! Posso entregar na quarta?',
  lida: false,
  dataEnvio: new Date('2026-10-11T12:00:00Z'),
  ...dados,
});

function criarPrismaFalso() {
  return {
    doadora: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    profissionalBlh: { findFirst: jest.fn() },
    mensagem: { findMany: jest.fn(), create: jest.fn(), updateMany: jest.fn(), groupBy: jest.fn() },
  };
}

describe('MensagensService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let notificacoes: { notificar: jest.Mock };
  let service: MensagensService;

  beforeEach(() => {
    prisma = criarPrismaFalso();
    notificacoes = { notificar: jest.fn().mockResolvedValue({}) };
    service = new MensagensService(prisma as unknown as PrismaService, notificacoes as unknown as NotificacoesService);
    prisma.doadora.findUnique.mockResolvedValue({ id: 2 });
    prisma.profissionalBlh.findFirst.mockResolvedValue({ id: 1 });
    prisma.mensagem.create.mockImplementation(async ({ data }) => mensagemDoBanco({ remetente: data.remetente, conteudo: data.conteudo }));
  });

  describe('permissão e existência', () => {
    it('403: doadora não acessa a conversa de outra, antes de buscar no banco', async () => {
      await expect(service.listar(5, MARIA)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.enviar(5, { conteudo: 'oi' }, MARIA)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.marcarLidas(5, MARIA)).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.doadora.findUnique).not.toHaveBeenCalled();
      expect(prisma.mensagem.create).not.toHaveBeenCalled();
    });

    it('404: conversa de doadora que não existe', async () => {
      prisma.doadora.findUnique.mockResolvedValue(null);
      await expect(service.listar(99, EQUIPE)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.enviar(99, { conteudo: 'oi' }, EQUIPE)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.mensagem.create).not.toHaveBeenCalled();
    });
  });

  describe('listar', () => {
    it('devolve as mais recentes em ordem de leitura (da mais antiga para a mais nova)', async () => {
      prisma.mensagem.findMany.mockResolvedValue([mensagemDoBanco({ id: 3 }), mensagemDoBanco({ id: 2 }), mensagemDoBanco({ id: 1 })]);
      const conversa = await service.listar(2, MARIA);
      expect(conversa.map((m) => m.id)).toEqual([1, 2, 3]);
      expect(prisma.mensagem.findMany.mock.calls[0][0]).toMatchObject({ where: { doadoraId: 2 }, take: 100 });
    });
  });

  describe('enviar', () => {
    it('doadora: grava na conversa dela, ligada à conta da equipe, sem notificação', async () => {
      await service.enviar(2, { conteudo: 'Posso entregar na quarta?' }, MARIA);
      expect(prisma.mensagem.create.mock.calls[0][0].data).toEqual({ doadoraId: 2, profissionalBlhId: 1, remetente: 'doadora', conteudo: 'Posso entregar na quarta?' });
      // A equipe vê pelo contador de não lidas.
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });

    it('equipe: grava na conversa da doadora da URL e avisa a doadora (nova_mensagem)', async () => {
      await service.enviar(2, { conteudo: 'Pode sim!' }, EQUIPE);
      expect(prisma.mensagem.create.mock.calls[0][0].data).toEqual({ doadoraId: 2, profissionalBlhId: 1, remetente: 'equipe', conteudo: 'Pode sim!' });
      expect(notificacoes.notificar).toHaveBeenCalledWith(2, 'nova_mensagem', expect.any(String));
      expect(prisma.profissionalBlh.findFirst).not.toHaveBeenCalled(); // já é o id do token
    });

    it('se a notificação falhar, a mensagem continua salva e o envio não falha', async () => {
      notificacoes.notificar.mockRejectedValue(new Error('banco caiu no meio'));
      const mensagem = await service.enviar(2, { conteudo: 'Pode sim!' }, EQUIPE);
      expect(mensagem).toMatchObject({ remetente: 'equipe', conteudo: 'Pode sim!' });
      expect(prisma.mensagem.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('marcarLidas', () => {
    it('doadora lê as mensagens da equipe; equipe lê as da doadora', async () => {
      prisma.mensagem.updateMany.mockResolvedValue({ count: 2 });
      expect(await service.marcarLidas(2, MARIA)).toEqual({ marcadas: 2 });
      expect(prisma.mensagem.updateMany.mock.calls[0][0].where).toEqual({ doadoraId: 2, remetente: 'equipe', lida: false });

      await service.marcarLidas(2, EQUIPE);
      expect(prisma.mensagem.updateMany.mock.calls[1][0].where).toEqual({ doadoraId: 2, remetente: 'doadora', lida: false });
    });
  });

  describe('conversas (caixa de entrada da equipe)', () => {
    it('uma linha por doadora, na ordem da última mensagem, com as não lidas de cada uma', async () => {
      prisma.mensagem.groupBy
        .mockResolvedValueOnce([{ doadoraId: 4 }, { doadoraId: 2 }]) // ordem da última mensagem
        .mockResolvedValueOnce([{ doadoraId: 4, _count: { _all: 3 } }]); // não lidas
      prisma.doadora.count.mockResolvedValue(2);
      prisma.doadora.findMany.mockResolvedValue([
        { id: 2, matricula: '0142', usuario: { nome: 'Maria Souza' } },
        { id: 4, matricula: null, usuario: { nome: 'Ana Lima' } },
      ]);
      prisma.mensagem.findMany.mockResolvedValue([
        { doadoraId: 2, ...mensagemDoBanco({ id: 5, remetente: 'equipe' }) },
        { doadoraId: 4, ...mensagemDoBanco({ id: 9 }) },
      ]);

      const { itens, total } = await service.conversas({ page: 1, pageSize: 20 });

      expect(total).toBe(2);
      expect(itens.map((c) => [c.nome, c.naoLidas, c.ultimaMensagem.id])).toEqual([
        ['Ana Lima', 3, 9],
        ['Maria Souza', 0, 5],
      ]);
    });

    it('sem nenhuma conversa: lista vazia, sem buscar mais nada', async () => {
      prisma.mensagem.groupBy.mockResolvedValue([]);
      prisma.doadora.count.mockResolvedValue(0);
      expect(await service.conversas({ page: 1, pageSize: 20 })).toEqual({ itens: [], total: 0 });
      expect(prisma.doadora.findMany).not.toHaveBeenCalled();
    });
  });

  it('naoLidas: soma as mensagens e conta as conversas', async () => {
    prisma.mensagem.groupBy.mockResolvedValue([{ doadoraId: 2, _count: { _all: 2 } }, { doadoraId: 4, _count: { _all: 1 } }]);
    expect(await service.naoLidas()).toEqual({ mensagens: 3, conversas: 2 });
    expect(prisma.mensagem.groupBy.mock.calls[0][0].where).toEqual({ remetente: 'doadora', lida: false });
  });
});
