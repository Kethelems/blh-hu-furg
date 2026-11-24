import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { PrismaService } from '../prisma/prisma.service';
import { MENSAGEM_SO_PROPRIO_CADASTRO } from '../common/permissoes';
import { DoadorasService } from './doadoras.service';
import { FichaDoadoraDto } from './dto/ficha.dto';
import { GeocodificacaoService } from './geocodificacao.service';

const EQUIPE: UsuarioAutenticado = { id: 1, perfil: 'equipe' };
const MARIA: UsuarioAutenticado = { id: 2, perfil: 'doadora' };

const fichaMinima: FichaDoadoraDto = {
  nome: 'Maria da Silva',
  email: 'maria@email.com',
  cpf: '52998224725',
  dataNascimento: '1995-04-20',
  aguaEncanada: true,
  redeEsgoto: true,
  possuiFreezer: true,
  energiaEletrica: true,
};

/** Linha de doadora como o Prisma devolveria (select de selecaoDoadora). */
function doadoraNoBanco(extra: Record<string, unknown> = {}) {
  return {
    id: 2,
    cpf: '52998224725',
    matricula: '0142',
    nomeMae: null,
    prontuario: null,
    cns: null,
    corRaca: null,
    estadoCivil: null,
    escolaridade: null,
    profissao: null,
    naturalidade: null,
    dataNascimento: new Date('1995-04-20T00:00:00Z'),
    cep: '96200-000',
    endereco: 'Rua General Osório, 320',
    complemento: null,
    bairro: 'Centro',
    cidade: 'Rio Grande/RS',
    pontoReferencia: null,
    rendaFamiliar: null,
    aguaEncanada: true,
    redeEsgoto: true,
    possuiFreezer: true,
    energiaEletrica: true,
    distanciaKmBlh: new Prisma.Decimal('0.42'),
    jaDoouAntes: false,
    dataDoacaoAnterior: null,
    dataValidadeExames: null,
    statusAptidao: 'apta',
    statusCadastro: 'ativo',
    dataInicioFrasco: null,
    coletaComExamesAAtualizar: false,
    usuario: { nome: 'Maria da Silva', email: 'maria@email.com', telefone: null },
    ...extra,
  };
}

function criarPrismaFalso() {
  return {
    usuario: { findUnique: jest.fn(), create: jest.fn() },
    doadora: { findUnique: jest.fn(), update: jest.fn(), count: jest.fn(), findMany: jest.fn() },
    historicoSaude: { findUnique: jest.fn(), upsert: jest.fn() },
    registroColeta: { findFirst: jest.fn() },
    lactente: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    $transaction: jest.fn((consultas: unknown[]) => Promise.all(consultas)),
  };
}

describe('DoadorasService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let geocodificacao: { calcularDistanciaKm: jest.Mock };
  let service: DoadorasService;

  beforeEach(() => {
    prisma = criarPrismaFalso();
    geocodificacao = { calcularDistanciaKm: jest.fn().mockResolvedValue(1.5) };
    service = new DoadorasService(prisma as unknown as PrismaService, geocodificacao as unknown as GeocodificacaoService);
  });

  // -------------------------------------------------------------------------
  describe('criar (autocadastro e cadastro pela equipe)', () => {
    beforeEach(() => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      prisma.doadora.findUnique.mockResolvedValue(null);
      prisma.usuario.create.mockResolvedValue({ id: 2 });
    });

    it('grava usuario + doadora + saúde + bebês numa única operação, com a distância calculada', async () => {
      const id = await service.criar(
        {
          ...fichaMinima,
          endereco: 'Rua General Osório, 320',
          cidade: 'Rio Grande/RS',
          historicoSaude: { tipoParto: 'cesarea', altura: 1.65 },
          lactentes: [{ nome: 'Helena' }, { nome: 'Heitor' }],
        },
        'hash-bcrypt',
      );

      expect(id).toBe(2);
      expect(prisma.usuario.create).toHaveBeenCalledTimes(1); // uma gravação só (transação do Prisma)
      const data = prisma.usuario.create.mock.calls[0][0].data;
      expect(data).toMatchObject({ tipo: 'doadora', senhaHash: 'hash-bcrypt' });
      expect(data.doadora.create.distanciaKmBlh).toBe(1.5);
      expect(data.doadora.create.historicoSaude.create).toMatchObject({ tipoParto: 'cesarea', altura: 1.65, tabagismo: null });
      expect(data.doadora.create.lactentes.create).toHaveLength(2);
    });

    it('não preenche matrícula nem status: matrícula nula até a aprovação (RN), status pelos defaults', async () => {
      await service.criar(fichaMinima, null);

      const doadora = prisma.usuario.create.mock.calls[0][0].data.doadora.create;
      expect(doadora.matricula).toBeUndefined();
      expect(doadora.statusAptidao).toBeUndefined();
      expect(doadora.statusCadastro).toBeUndefined();
    });

    it('cadastro pela equipe (UC08) grava sem senha', async () => {
      await service.criar(fichaMinima, null);
      expect(prisma.usuario.create.mock.calls[0][0].data.senhaHash).toBeNull();
    });

    it('409 quando o e-mail já existe, sem gravar nada', async () => {
      prisma.usuario.findUnique.mockResolvedValue({ id: 9 });
      await expect(service.criar(fichaMinima, null)).rejects.toThrow(new ConflictException('Este e-mail já está cadastrado.'));
      expect(prisma.usuario.create).not.toHaveBeenCalled();
    });

    it('409 quando o CPF já existe, sem gravar nada', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ id: 9 });
      await expect(service.criar(fichaMinima, null)).rejects.toThrow(new ConflictException('Este CPF já está cadastrado.'));
      expect(prisma.usuario.create).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  describe('buscar', () => {
    it('equipe consulta qualquer cadastro; datas e decimais saem no formato da API', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());

      const doadora = await service.buscar(2, EQUIPE);

      expect(doadora).toMatchObject({ id: 2, nome: 'Maria da Silva', dataNascimento: '1995-04-20', distanciaKmBlh: 0.42 });
      expect(doadora).not.toHaveProperty('historicoSaude'); // dado de saúde nunca vem no cadastro
      expect(doadora).not.toHaveProperty('usuario');
    });

    it('doadora consulta o próprio cadastro', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      await expect(service.buscar(2, MARIA)).resolves.toMatchObject({ id: 2 });
    });

    it('403 quando a doadora tenta ver outro cadastro, antes mesmo de consultar o banco', async () => {
      await expect(service.buscar(3, MARIA)).rejects.toThrow(new ForbiddenException(MENSAGEM_SO_PROPRIO_CADASTRO));
      expect(prisma.doadora.findUnique).not.toHaveBeenCalled(); // não revela se o id 3 existe
    });

    it('404 quando o id não existe', async () => {
      prisma.doadora.findUnique.mockResolvedValue(null);
      await expect(service.buscar(99, EQUIPE)).rejects.toThrow(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  describe('atualizar', () => {
    beforeEach(() => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      prisma.doadora.update.mockImplementation(async ({ data }) => doadoraNoBanco({ ...data, usuario: doadoraNoBanco().usuario }));
      prisma.usuario.findUnique.mockResolvedValue(null);
    });

    it('doadora edita o próprio telefone e complemento', async () => {
      await service.atualizar(2, { telefone: '53999998888', complemento: 'Casa 2' }, MARIA);

      const data = prisma.doadora.update.mock.calls[0][0].data;
      expect(data.complemento).toBe('Casa 2');
      expect(data.usuario.update.telefone).toBe('53999998888');
    });

    it('403 quando a doadora tenta editar outro cadastro', async () => {
      await expect(service.atualizar(3, { telefone: '53999998888' }, MARIA)).rejects.toThrow(ForbiddenException);
      expect(prisma.doadora.update).not.toHaveBeenCalled();
    });

    it('403 quando a doadora tenta trocar o próprio CPF ou data de nascimento (só a equipe corrige)', async () => {
      await expect(service.atualizar(2, { cpf: '11144477735' }, MARIA)).rejects.toThrow(ForbiddenException);
      await expect(service.atualizar(2, { dataNascimento: '1990-01-01' }, MARIA)).rejects.toThrow(ForbiddenException);
    });

    it('equipe corrige o CPF; 409 se o novo CPF já pertence a outra doadora', async () => {
      prisma.doadora.findUnique
        .mockResolvedValueOnce(doadoraNoBanco()) // cadastro atual
        .mockResolvedValueOnce({ id: 7 }); // CPF novo já em uso
      await expect(service.atualizar(2, { cpf: '11144477735' }, EQUIPE)).rejects.toThrow(
        new ConflictException('Este CPF já está cadastrado.'),
      );
    });

    it('400 ao tentar apagar um campo obrigatório (ex.: nome: null)', async () => {
      await expect(service.atualizar(2, { nome: null as unknown as string }, EQUIPE)).rejects.toThrow(BadRequestException);
    });

    it('RF26: recalcula a distância quando a rua muda', async () => {
      await service.atualizar(2, { endereco: 'Rua Nova, 10' }, MARIA);

      expect(geocodificacao.calcularDistanciaKm).toHaveBeenCalledWith({ endereco: 'Rua Nova, 10', cidade: 'Rio Grande/RS' });
      expect(prisma.doadora.update.mock.calls[0][0].data.distanciaKmBlh).toBe(1.5);
    });

    it('RF26: NÃO recalcula quando o endereço não mudou (só em gravação de endereço)', async () => {
      await service.atualizar(2, { complemento: 'Casa 2', endereco: 'Rua General Osório, 320' }, MARIA);

      expect(geocodificacao.calcularDistanciaKm).not.toHaveBeenCalled();
      expect(prisma.doadora.update.mock.calls[0][0].data).not.toHaveProperty('distanciaKmBlh');
    });

    it('não mexe em status nem em matrícula (UC15: editar não dispara nova validação)', async () => {
      await service.atualizar(2, { bairro: 'Cassino' }, EQUIPE);

      const data = prisma.doadora.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('statusAptidao');
      expect(data).not.toHaveProperty('statusCadastro');
      expect(data).not.toHaveProperty('matricula');
    });

    it('400 para data de doação anterior quando ela nunca doou', async () => {
      await expect(service.atualizar(2, { dataDoacaoAnterior: '2024-01-10' }, MARIA)).rejects.toThrow(BadRequestException);
    });
  });

  // -------------------------------------------------------------------------
  describe('arquivar e reativar', () => {
    it('doadora arquiva o próprio cadastro (RF28): só muda statusCadastro, nada é excluído', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco({ statusCadastro: 'arquivado' }));

      const doadora = await service.arquivar(2, MARIA);

      expect(prisma.doadora.update.mock.calls[0][0].data).toEqual({ statusCadastro: 'arquivado' });
      expect(doadora).toMatchObject({ statusCadastro: 'arquivado', matricula: '0142' }); // matrícula preservada
    });

    it('403 quando a doadora tenta arquivar outro cadastro', async () => {
      await expect(service.arquivar(3, MARIA)).rejects.toThrow(ForbiddenException);
    });

    it('409 ao arquivar um cadastro já inativo', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco({ statusCadastro: 'arquivado' }));
      await expect(service.arquivar(2, EQUIPE)).rejects.toThrow(new ConflictException('Este cadastro já está inativo.'));
    });

    it('reativar (UC15): volta a ativo com a MESMA matrícula e aptidão pendente (exige novos exames)', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco({ statusCadastro: 'arquivado', statusAptidao: 'apta' }));
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco({ statusCadastro: 'ativo', statusAptidao: 'pendente' }));

      const doadora = await service.reativar(2);

      const data = prisma.doadora.update.mock.calls[0][0].data;
      expect(data).toEqual({ statusCadastro: 'ativo', statusAptidao: 'pendente', coletaComExamesAAtualizar: false });
      expect(data).not.toHaveProperty('matricula');
      expect(doadora.matricula).toBe('0142');
    });

    it('409 ao reativar um cadastro que já está ativo', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      await expect(service.reativar(2)).rejects.toThrow(new ConflictException('Este cadastro já está ativo.'));
    });

    it('404 ao reativar id inexistente', async () => {
      prisma.doadora.findUnique.mockResolvedValue(null);
      await expect(service.reativar(99)).rejects.toThrow(NotFoundException);
    });
  });

  // -------------------------------------------------------------------------
  describe('início do frasco (validade de 15 dias do leite, decisão de 2026-11-19)', () => {
    const KIT = { dataRealizada: new Date('2026-11-10T15:00:00Z') };

    it('doadora informa o dia em que começou a guardar o leite, depois de receber o kit', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      prisma.registroColeta.findFirst.mockResolvedValue(KIT);
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco({ dataInicioFrasco: new Date('2026-11-12T00:00:00Z') }));

      const doadora = await service.informarInicioFrasco(2, { data: '2026-11-12' }, MARIA);

      const { data } = prisma.doadora.update.mock.calls[0][0];
      expect(data.dataInicioFrasco).toEqual(new Date('2026-11-12T00:00:00Z'));
      // Guarda quando a data foi informada: corrigir a data faz o aviso dos 15 dias valer de novo.
      expect(data.inicioFrascoInformadoEm).toEqual(expect.any(Date));
      expect(doadora.dataInicioFrasco).toBe('2026-11-12');
    });

    it('422 antes de receber o kit e 422 com data anterior à entrega do kit', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco());
      prisma.registroColeta.findFirst.mockResolvedValueOnce(null);
      await expect(service.informarInicioFrasco(2, { data: '2026-11-12' }, MARIA)).rejects.toThrow(/depois de receber o kit/);

      prisma.registroColeta.findFirst.mockResolvedValueOnce(KIT);
      await expect(service.informarInicioFrasco(2, { data: '2026-11-09' }, MARIA)).rejects.toThrow(/antes da entrega do kit \(10\/11\)/);
      expect(prisma.doadora.update).not.toHaveBeenCalled();
    });

    it('403 quando a doadora tenta informar no cadastro de outra', async () => {
      await expect(service.informarInicioFrasco(3, { data: '2026-11-12' }, MARIA)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('liberar coleta com exames a atualizar (decisão de 2026-11-19)', () => {
    it('lista "aguardando kit" inclui as pendentes liberadas, sem atrapalhar a busca por nome', async () => {
      prisma.doadora.count.mockReturnValue(0);
      prisma.doadora.findMany.mockReturnValue([]);
      await service.listar({ aguardandoKit: true, busca: 'Maria', page: 1, pageSize: 10 });

      const { where } = prisma.doadora.count.mock.calls[0][0];
      expect(where.AND).toEqual([{ OR: [{ statusAptidao: 'apta' }, { statusAptidao: 'pendente', coletaComExamesAAtualizar: true }] }]);
      expect(where.statusAptidao).toBeUndefined();
      expect(where.OR[0]).toEqual({ usuario: { nome: { contains: 'Maria', mode: 'insensitive' } } });
    });

    it('equipe libera uma doadora ativa e pendente', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco({ statusAptidao: 'pendente', matricula: null }));
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco({ statusAptidao: 'pendente', coletaComExamesAAtualizar: true }));

      const doadora = await service.liberarColeta(2, { liberada: true });

      expect(prisma.doadora.update.mock.calls[0][0].data).toEqual({ coletaComExamesAAtualizar: true });
      expect(doadora.coletaComExamesAAtualizar).toBe(true);
      expect(doadora.statusAptidao).toBe('pendente'); // a aptidão não muda
    });

    it('422 para doadora apta, não apta ou arquivada', async () => {
      for (const extra of [{ statusAptidao: 'apta' }, { statusAptidao: 'nao_apta' }, { statusAptidao: 'pendente', statusCadastro: 'arquivado' }]) {
        prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco(extra));
        await expect(service.liberarColeta(2, { liberada: true })).rejects.toThrow(UnprocessableEntityException);
      }
      expect(prisma.doadora.update).not.toHaveBeenCalled();
    });

    it('retirar a liberação é sempre permitido', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco({ statusAptidao: 'apta', coletaComExamesAAtualizar: true }));
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco());
      await service.liberarColeta(2, { liberada: false });
      expect(prisma.doadora.update.mock.calls[0][0].data).toEqual({ coletaComExamesAAtualizar: false });
    });
  });

  describe('código de acesso (criar ou redefinir senha, decisão de 2026-11-24)', () => {
    it('gera 6 números, guarda só o hash (nunca o código) e vale 24 horas', async () => {
      prisma.doadora.findUnique.mockResolvedValue(doadoraNoBanco({ usuario: { ...doadoraNoBanco().usuario, googleSub: null } }));
      prisma.doadora.update.mockResolvedValue(doadoraNoBanco());
      const antes = Date.now();

      const { codigo, validoAte } = await service.gerarCodigoAcesso(2);

      expect(codigo).toMatch(/^\d{6}$/);
      const { data } = prisma.doadora.update.mock.calls[0][0];
      expect(data.codigoAcessoHash).not.toContain(codigo);
      await expect(bcrypt.compare(codigo, data.codigoAcessoHash)).resolves.toBe(true);
      const horas = (new Date(validoAte).getTime() - antes) / 3_600_000;
      expect(horas).toBeGreaterThan(23.9);
      expect(horas).toBeLessThan(24.1);
    });

    it('422 para conta criada pelo Google e para cadastro arquivado, sem gravar nada', async () => {
      prisma.doadora.findUnique.mockResolvedValueOnce(doadoraNoBanco({ usuario: { ...doadoraNoBanco().usuario, googleSub: 'google-123' } }));
      await expect(service.gerarCodigoAcesso(2)).rejects.toThrow(/conta Google/);
      prisma.doadora.findUnique.mockResolvedValueOnce(doadoraNoBanco({ statusCadastro: 'arquivado', usuario: { ...doadoraNoBanco().usuario, googleSub: null } }));
      await expect(service.gerarCodigoAcesso(2)).rejects.toThrow(/arquivado/);
      expect(prisma.doadora.update).not.toHaveBeenCalled();
    });
  });

  describe('histórico de saúde (dado sensível)', () => {
    it('doadora lê o próprio histórico; null quando ainda não preencheu (estado vazio)', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ id: 2 });
      prisma.historicoSaude.findUnique.mockResolvedValue(null);

      await expect(service.buscarHistorico(2, MARIA)).resolves.toBeNull();
    });

    it('403 quando a doadora tenta ler o histórico de outra', async () => {
      await expect(service.buscarHistorico(3, MARIA)).rejects.toThrow(ForbiddenException);
      expect(prisma.historicoSaude.findUnique).not.toHaveBeenCalled();
    });

    it('PUT substitui o histórico inteiro: campo não enviado vira null', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ id: 2 });
      prisma.historicoSaude.upsert.mockImplementation(async ({ update }) => ({ id: 1, doadoraId: 2, ...update }));

      await service.salvarHistorico(2, { tabagismo: false }, MARIA);

      const { update, create } = prisma.historicoSaude.upsert.mock.calls[0][0];
      expect(update).toMatchObject({ tabagismo: false, etilismo: null, exameHiv: null });
      expect(create.doadoraId).toBe(2);
    });
  });

  // -------------------------------------------------------------------------
  describe('lactentes', () => {
    it('404 ao editar um bebê que não pertence à doadora do id (evita trocar o id na URL)', async () => {
      prisma.lactente.findFirst.mockResolvedValue(null);

      await expect(service.atualizarLactente(2, 50, { nome: 'X' }, MARIA)).rejects.toThrow(
        new NotFoundException('Bebê não encontrado.'),
      );
      expect(prisma.lactente.findFirst).toHaveBeenCalledWith({ where: { id: 50, doadoraId: 2 }, select: { id: true } });
      expect(prisma.lactente.update).not.toHaveBeenCalled();
    });

    it('edição de bebê só altera os campos enviados', async () => {
      prisma.lactente.findFirst.mockResolvedValue({ id: 50 });
      prisma.lactente.update.mockResolvedValue({ id: 50, doadoraId: 2, nome: 'Helena', dataNascimento: null, pesoNascer: null, comprimento: null });

      await service.atualizarLactente(2, 50, { nome: 'Helena' }, MARIA);

      const data = prisma.lactente.update.mock.calls[0][0].data;
      expect(data.nome).toBe('Helena');
      expect(data.sexo).toBeUndefined(); // undefined = o Prisma não altera a coluna
    });
  });
});
