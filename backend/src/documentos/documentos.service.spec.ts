import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, PayloadTooLargeException, UnprocessableEntityException } from '@nestjs/common';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { hojeNoBlh } from '../common/datas';
import { DocumentosService, daquiAMeses } from './documentos.service';
import { detectarTipoArquivo } from './tipo-arquivo';

const EQUIPE: UsuarioAutenticado = { id: 1, perfil: 'equipe' };
const MARIA: UsuarioAutenticado = { id: 2, perfil: 'doadora' };

const PDF = Buffer.from('%PDF-1.7\n conteúdo de teste');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const EXE = Buffer.from('MZ\x90\x00 executável do Windows');

const arquivo = (buffer: Buffer, size = buffer.length) => ({ buffer, size, originalname: 'exame.pdf' }) as Express.Multer.File;

function criarPrismaFalso() {
  return {
    doadora: { findUnique: jest.fn(), update: jest.fn() },
    documentoExame: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    mensagem: { create: jest.fn((args) => ({ operacao: 'mensagem', ...args })) },
    notificacao: { create: jest.fn((args) => ({ operacao: 'notificacao', ...args })) },
    $transaction: jest.fn(async (operacoes: unknown[]) => operacoes),
  };
}

describe('detectarTipoArquivo (assinatura do conteúdo)', () => {
  it('reconhece PDF, PNG e JPG pelos primeiros bytes', () => {
    expect(detectarTipoArquivo(PDF)?.mime).toBe('application/pdf');
    expect(detectarTipoArquivo(PNG)?.mime).toBe('image/png');
    expect(detectarTipoArquivo(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
  });

  it('recusa executável, mesmo que o nome seja "exame.pdf"', () => {
    expect(detectarTipoArquivo(EXE)).toBeNull();
  });
});

describe('daquiAMeses (validade dos exames)', () => {
  it('soma 6 meses mantendo o dia', () => {
    expect(daquiAMeses(6, new Date('2026-03-15T12:00:00Z')).toISOString().slice(0, 10)).toBe('2026-09-15');
  });

  it('31/08 + 6 meses = último dia de fevereiro (não "pula" para março)', () => {
    expect(daquiAMeses(6, new Date('2026-08-31T12:00:00Z')).toISOString().slice(0, 10)).toBe('2027-02-28');
  });

  it('"hoje" é a data de Brasília: 22h do dia 25 no Brasil (01h do dia 26 em UTC) ainda é dia 25', () => {
    expect(hojeNoBlh(new Date('2026-09-26T01:00:00Z')).toISOString().slice(0, 10)).toBe('2026-09-25');
  });
});

describe('DocumentosService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let service: DocumentosService;

  beforeEach(() => {
    prisma = criarPrismaFalso();
    service = new DocumentosService(prisma as unknown as PrismaService, new NotificacoesService(prisma as unknown as PrismaService));
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, matricula: null });
  });

  // -------------------------------------------------------------------------
  describe('enviar', () => {
    it('grava arquivo e registro no MESMO insert (sem registro fantasma)', async () => {
      prisma.documentoExame.create.mockResolvedValue({ id: 10, doadoraId: 2, tipoDocumento: 'exame_laboratorial' });

      await service.enviar(2, 'exame_laboratorial', arquivo(PDF), MARIA);

      expect(prisma.documentoExame.create).toHaveBeenCalledTimes(1);
      const { data, select } = prisma.documentoExame.create.mock.calls[0][0];
      expect(data).toMatchObject({ doadoraId: 2, tipoDocumento: 'exame_laboratorial' });
      expect(Buffer.from(data.arquivo).equals(PDF)).toBe(true);
      expect(select).not.toHaveProperty('arquivo'); // a resposta não devolve o conteúdo
    });

    it('400 sem arquivo', async () => {
      await expect(service.enviar(2, 'outro', undefined, MARIA)).rejects.toThrow(BadRequestException);
    });

    it('400 para formato não aceito (executável renomeado)', async () => {
      await expect(service.enviar(2, 'outro', arquivo(EXE), MARIA)).rejects.toThrow(
        new BadRequestException('Formato não aceito. Envie uma foto (JPG ou PNG) ou um PDF.'),
      );
      expect(prisma.documentoExame.create).not.toHaveBeenCalled();
    });

    it('413 acima de 10 MB', async () => {
      await expect(service.enviar(2, 'outro', arquivo(PDF, 10 * 1024 * 1024 + 1), MARIA)).rejects.toThrow(PayloadTooLargeException);
    });

    it('403 quando a doadora envia para o cadastro de outra', async () => {
      await expect(service.enviar(3, 'outro', arquivo(PDF), MARIA)).rejects.toThrow(ForbiddenException);
    });

    it('equipe envia em nome da doadora; 404 se a doadora não existe', async () => {
      prisma.doadora.findUnique.mockResolvedValue(null);
      await expect(service.enviar(99, 'outro', arquivo(PDF), EQUIPE)).rejects.toThrow(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  describe('baixar', () => {
    it('equipe baixa qualquer documento, com o tipo detectado pelo conteúdo', async () => {
      prisma.documentoExame.findUnique.mockResolvedValue({ id: 10, doadoraId: 2, tipoDocumento: 'carteira_gestante', arquivo: PNG });

      const { tipo, nome } = await service.baixar(10, EQUIPE);

      expect(tipo.mime).toBe('image/png');
      expect(nome).toBe('carteira_gestante-10.png');
    });

    it('403 quando a doadora tenta baixar documento de outra', async () => {
      prisma.documentoExame.findUnique.mockResolvedValue({ id: 10, doadoraId: 3, tipoDocumento: 'outro', arquivo: PDF });
      await expect(service.baixar(10, MARIA)).rejects.toThrow(ForbiddenException);
    });

    it('404 para documento inexistente', async () => {
      prisma.documentoExame.findUnique.mockResolvedValue(null);
      await expect(service.baixar(10, EQUIPE)).rejects.toThrow(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  describe('definirAptidao (UC09)', () => {
    const operacoesGravadas = () => prisma.$transaction.mock.calls[0][0] as unknown[];
    beforeEach(() => {
      prisma.doadora.update.mockImplementation((args) => ({ operacao: 'doadora', ...args }));
      prisma.$transaction.mockImplementation(async (operacoes: unknown[]) => [
        { id: 2, matricula: '0142', usuario: { nome: 'Maria', email: 'm@e.com', telefone: null }, dataNascimento: new Date(), dataDoacaoAnterior: null, dataValidadeExames: new Date(), distanciaKmBlh: null },
        ...operacoes.slice(1),
      ]);
    });

    it('1ª aprovação: grava a matrícula informada, validade de 6 meses e notificação automática cadastro_aprovado', async () => {
      prisma.doadora.findUnique.mockResolvedValueOnce({ id: 2, matricula: null }).mockResolvedValueOnce(null); // matrícula livre

      await service.definirAptidao(2, { statusAptidao: 'apta', matricula: '0142' }, EQUIPE);

      const { data } = prisma.doadora.update.mock.calls[0][0];
      expect(data).toMatchObject({ statusAptidao: 'apta', matricula: '0142', coletaComExamesAAtualizar: false });
      expect(data.dataValidadeExames).toEqual(daquiAMeses(6));
      expect(data).not.toHaveProperty('statusCadastro'); // status independentes
      expect(prisma.notificacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ doadoraId: 2, tipo: 'cadastro_aprovado' }),
      });
      expect(prisma.notificacao.create.mock.calls[0][0].data).not.toHaveProperty('enviadaPor'); // automática
      expect(prisma.mensagem.create).not.toHaveBeenCalled();
      expect(operacoesGravadas()).toHaveLength(2); // tudo na mesma transação
    });

    // Decisões da autora em 2026-11-23 (auditoria).
    it('422 para cadastro arquivado: reativa antes de definir a aptidão, sem gravar nada', async () => {
      prisma.doadora.findUnique.mockResolvedValueOnce({ id: 2, matricula: '0142', statusCadastro: 'arquivado', statusAptidao: 'pendente' });
      await expect(service.definirAptidao(2, { statusAptidao: 'apta' }, EQUIPE)).rejects.toThrow(/arquivado/);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('confirmar "apta" de novo SEM documento novo mantém a validade (não ganha 6 meses sem exame)', async () => {
      const validade = new Date('2027-03-10T00:00:00Z'); // última validação em 10/09/2026
      prisma.doadora.findUnique.mockResolvedValueOnce({ id: 2, matricula: '0142', statusCadastro: 'ativo', statusAptidao: 'apta', dataValidadeExames: validade });
      prisma.documentoExame.findFirst.mockResolvedValue(null);

      await service.definirAptidao(2, { statusAptidao: 'apta' }, EQUIPE);

      expect(prisma.doadora.update.mock.calls[0][0].data).not.toHaveProperty('dataValidadeExames');
      // Só conta documento de um dia POSTERIOR à validação (início de 11/09 em Rio Grande = 03h UTC).
      expect(prisma.documentoExame.findFirst.mock.calls[0][0].where).toEqual({ doadoraId: 2, dataEnvio: { gte: new Date('2026-09-11T03:00:00Z') } });
    });

    it('confirmar "apta" de novo COM documento enviado depois da validação renova os 6 meses', async () => {
      prisma.doadora.findUnique.mockResolvedValueOnce({ id: 2, matricula: '0142', statusCadastro: 'ativo', statusAptidao: 'apta', dataValidadeExames: new Date('2027-03-10T00:00:00Z') });
      prisma.documentoExame.findFirst.mockResolvedValue({ id: 9 });

      await service.definirAptidao(2, { statusAptidao: 'apta' }, EQUIPE);

      expect(prisma.doadora.update.mock.calls[0][0].data.dataValidadeExames).toEqual(daquiAMeses(6));
    });

    it('400 na 1ª aprovação sem matrícula', async () => {
      await expect(service.definirAptidao(2, { statusAptidao: 'apta' }, EQUIPE)).rejects.toThrow(
        new BadRequestException('Informe a matrícula para aprovar o cadastro.'),
      );
    });

    it('409 quando a matrícula já pertence a outra doadora', async () => {
      prisma.doadora.findUnique.mockResolvedValueOnce({ id: 2, matricula: null }).mockResolvedValueOnce({ id: 7 });
      await expect(service.definirAptidao(2, { statusAptidao: 'apta', matricula: '0142' }, EQUIPE)).rejects.toThrow(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('revalidação (já tem matrícula): mantém a matrícula e NÃO gera cadastro_aprovado de novo', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ id: 2, matricula: '0089' });

      await service.definirAptidao(2, { statusAptidao: 'apta' }, EQUIPE);

      expect(prisma.doadora.update.mock.calls[0][0].data).not.toHaveProperty('matricula');
      expect(prisma.notificacao.create).not.toHaveBeenCalled();
    });

    it('422 ao tentar trocar a matrícula já atribuída (matrícula é preservada)', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ id: 2, matricula: '0089' });
      await expect(service.definirAptidao(2, { statusAptidao: 'apta', matricula: '0200' }, EQUIPE)).rejects.toThrow(UnprocessableEntityException);
    });

    it('não apta: motivo vira MENSAGEM manual da equipe, e nenhuma notificação é criada (UC16)', async () => {
      await service.definirAptidao(2, { statusAptidao: 'nao_apta', motivo: 'Exame de HTLV ilegível.' }, EQUIPE);

      expect(prisma.mensagem.create).toHaveBeenCalledWith({
        data: { doadoraId: 2, profissionalBlhId: 1, remetente: 'equipe', conteudo: 'Exame de HTLV ilegível.' },
      });
      expect(prisma.notificacao.create).not.toHaveBeenCalled();
      expect(prisma.doadora.update.mock.calls[0][0].data).toEqual({ statusAptidao: 'nao_apta', coletaComExamesAAtualizar: false });
    });

    it('400 ao marcar não apta sem motivo', async () => {
      await expect(service.definirAptidao(2, { statusAptidao: 'nao_apta' }, EQUIPE)).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('400 ao informar matrícula fora da aprovação', async () => {
      await expect(service.definirAptidao(2, { statusAptidao: 'pendente', matricula: '0142' }, EQUIPE)).rejects.toThrow(BadRequestException);
    });

    it('404 para doadora inexistente', async () => {
      prisma.doadora.findUnique.mockResolvedValue(null);
      await expect(service.definirAptidao(99, { statusAptidao: 'pendente' }, EQUIPE)).rejects.toThrow(NotFoundException);
    });
  });
});
