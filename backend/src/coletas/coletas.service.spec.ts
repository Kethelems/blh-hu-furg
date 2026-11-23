import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { hojeNoBlh } from '../common/datas';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { ColetasService } from './coletas.service';
import { RegistrarColetaDto } from './dto/coletas.dto';

const MARIA: UsuarioAutenticado = { id: 2, perfil: 'doadora' };
const EQUIPE: UsuarioAutenticado = { id: 1, perfil: 'equipe' };

/** Próximo dia da semana (1 = segunda ... 5 = sexta) a partir de amanhã, em "AAAA-MM-DD". */
function proximo(diaSemana: number): string {
  const data = hojeNoBlh();
  do data.setUTCDate(data.getUTCDate() + 1);
  while (data.getUTCDay() !== diaSemana);
  return data.toISOString().slice(0, 10);
}

const CADASTRO_OK = { statusAptidao: 'apta', statusCadastro: 'ativo', endereco: 'Rua General Osório, 320', complemento: 'casa 2', bairro: 'Centro', cidade: 'Rio Grande/RS' };

/** Coleta no formato que o select do Service devolve (para o mapper). */
function coletaDoBanco(dados: Record<string, unknown> = {}) {
  return {
    id: 7,
    doadoraId: 2,
    tipo: 'coleta_leite',
    dataAgendada: null,
    periodo: null,
    localColeta: 'domiciliar',
    postoSelecionado: null,
    endereco: 'Rua General Osório, 320, casa 2',
    bairro: 'Centro',
    quantidadeFrascos: 3,
    statusColeta: 'solicitada',
    observacoes: null,
    criadoEm: new Date('2026-10-06T15:00:00Z'),
    doadora: { matricula: '0142', usuario: { nome: 'Maria Souza' } },
    registroColeta: null,
    ...dados,
  };
}

function criarPrismaFalso() {
  const prismaFalso = {
    doadora: { findUnique: jest.fn(), update: jest.fn((args) => ({ operacao: 'doadora', ...args })) },
    coleta: { findFirst: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), findMany: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
    registroColeta: { findUnique: jest.fn(), create: jest.fn((args) => ({ operacao: 'registro', ...args })), update: jest.fn((args) => ({ operacao: 'resultado', ...args })) },
    notificacao: { create: jest.fn((args) => ({ operacao: 'notificacao', ...args })) },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  // Lista de operações: devolve o "resultado" de cada uma (as falsas acima devolvem os próprios
  // argumentos). Função (transação interativa): roda com o próprio prisma falso.
  prismaFalso.$transaction.mockImplementation(async (operacoes: unknown) =>
    typeof operacoes === 'function' ? operacoes(prismaFalso) : Promise.all(operacoes as unknown[]),
  );
  return prismaFalso;
}

describe('ColetasService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let service: ColetasService;

  beforeEach(() => {
    prisma = criarPrismaFalso();
    service = new ColetasService(prisma as unknown as PrismaService, new NotificacoesService(prisma as unknown as PrismaService));
    prisma.doadora.findUnique.mockResolvedValue(CADASTRO_OK);
  });

  // ---------------------------------------------------------------------------
  describe('solicitar (UC04: doadora informa disponibilidade)', () => {
    const pedido = { localColeta: 'domiciliar' as const, quantidadeFrascos: 3 };

    beforeEach(() => {
      // 1ª consulta: kit entregue (existe); 2ª: coleta em aberto (não existe).
      prisma.coleta.findFirst.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null);
      prisma.coleta.create.mockResolvedValue(coletaDoBanco());
    });

    it('cria a coleta "solicitada", sem data, com o endereço COPIADO do cadastro', async () => {
      const coleta = await service.solicitar(pedido, MARIA);

      const { data } = prisma.coleta.create.mock.calls[0][0];
      expect(data).toMatchObject({ doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'solicitada', endereco: 'Rua General Osório, 320, casa 2', bairro: 'Centro', quantidadeFrascos: 3 });
      expect(data.dataAgendada).toBeUndefined(); // quem marca a data é a equipe (RN01)
      expect(coleta.rota.descricao).toMatch(/segunda ou quarta/i);
    });

    it('422 se a doadora ainda não está apta', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, statusAptidao: 'pendente' });
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(UnprocessableEntityException);
      expect(prisma.coleta.create).not.toHaveBeenCalled();
    });

    it('pendente liberada pela equipe com exames a atualizar: pode informar o leite (decisão de 2026-11-19)', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, statusAptidao: 'pendente', coletaComExamesAAtualizar: true });
      await service.solicitar(pedido, MARIA);
      expect(prisma.coleta.create).toHaveBeenCalled();
    });

    it('não apta continua bloqueada mesmo com a marca de liberação', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, statusAptidao: 'nao_apta', coletaComExamesAAtualizar: true });
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(UnprocessableEntityException);
    });

    it('422 se o kit ainda não foi entregue', async () => {
      prisma.coleta.findFirst.mockReset().mockResolvedValueOnce(null);
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(/kit de coleta/);
      expect(prisma.coleta.create).not.toHaveBeenCalled();
    });

    it('trava a doadora e confere de novo dentro da transação: dois pedidos simultâneos não duplicam', async () => {
      // A 1ª conferência (fora) não achou nada; dentro da transação, o pedido do outro toque já existe.
      prisma.coleta.findFirst.mockReset().mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 9 });
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(ConflictException);
      expect(prisma.$queryRaw).toHaveBeenCalled();
      expect(prisma.coleta.create).not.toHaveBeenCalled();
    });

    it('409 se já existe coleta de leite em aberto', async () => {
      prisma.coleta.findFirst.mockReset().mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce({ id: 5 });
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(ConflictException);
    });

    it('422 se pede coleta em casa morando fora de Rio Grande', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, cidade: 'Pelotas/RS' });
      await expect(service.solicitar(pedido, MARIA)).rejects.toThrow(/só em Rio Grande/);
    });

    it('no posto: grava o posto e NÃO copia o endereço da casa', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, cidade: 'São José do Norte/RS' });
      await service.solicitar({ localColeta: 'posto', postoSelecionado: 'hidroviaria', quantidadeFrascos: 2 }, MARIA);
      expect(prisma.coleta.create.mock.calls[0][0].data).toMatchObject({ localColeta: 'posto', postoSelecionado: 'hidroviaria', endereco: null, bairro: null });
    });

    it('400 se manda posto numa coleta em casa', async () => {
      await expect(service.solicitar({ ...pedido, postoSelecionado: 'he_ufpel' }, MARIA)).rejects.toThrow(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('agendar (UC10 + RN01)', () => {
    beforeEach(() => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'solicitada', localColeta: 'domiciliar', postoSelecionado: null, bairro: 'Centro', dataAgendada: null, periodo: null });
      prisma.coleta.update.mockResolvedValue(coletaDoBanco({ statusColeta: 'agendada' }));
    });

    it('agenda dentro da rota e avisa a doadora (notificação automática de confirmação)', async () => {
      await service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde' });

      expect(prisma.coleta.update.mock.calls[0][0].data).toMatchObject({ statusColeta: 'agendada', periodo: 'tarde', confirmadaEm: null, pediuOutraDataEm: null });
      const notificacao = prisma.notificacao.create.mock.calls[0][0].data;
      expect(notificacao).toMatchObject({ doadoraId: 2, tipo: 'confirmacao' });
      expect(notificacao).not.toHaveProperty('enviadaPor'); // automática: sem profissional
    });

    it('recado da equipe vai na notificação e NÃO apaga a observação que a doadora escreveu no pedido', async () => {
      await service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde', recado: 'Deixe os frascos na caixa térmica.' });

      expect(prisma.coleta.update.mock.calls[0][0].data).not.toHaveProperty('observacoes');
      expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).toMatch(/agendada para .*. Recado da equipe: Deixe os frascos na caixa térmica.$/);
    });

    it('sem recado, a notificação é só a confirmação', async () => {
      await service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).not.toMatch(/Recado/);
    });

    it('422 (e não 400) fora da rota: Centro numa sexta', async () => {
      const erro = await service.agendar(7, { dataAgendada: proximo(5), periodo: 'tarde' }).catch((e) => e);
      expect(erro).toBeInstanceOf(UnprocessableEntityException);
      expect(erro.message).toMatch(/segunda ou quarta-feira à tarde/);
      expect(prisma.coleta.update).not.toHaveBeenCalled(); // nada foi alterado
    });

    it('fora da rota COM motivo (feriado): aceita, grava o motivo e avisa a doadora (decisão de 2026-11-20)', async () => {
      await service.agendar(7, { dataAgendada: proximo(4), periodo: 'manha', motivoForaDaRota: 'Feriado de Natal', recado: 'Vamos ligar antes.' });

      expect(prisma.coleta.update.mock.calls[0][0].data).toMatchObject({ motivoForaDaRota: 'Feriado de Natal', periodo: 'manha', statusColeta: 'agendada' });
      const mensagem = prisma.notificacao.create.mock.calls[0][0].data.mensagem;
      expect(mensagem).toMatch(/Fora do dia de costume da rota: Feriado de Natal\./);
      // O recado continua no fim, onde o app separa o "Recado da equipe".
      expect(mensagem).toMatch(/Recado da equipe: Vamos ligar antes\.$/);
    });

    it('motivo informado num dia que já está na rota: não grava exceção', async () => {
      await service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde', motivoForaDaRota: 'Feriado' });
      expect(prisma.coleta.update.mock.calls[0][0].data.motivoForaDaRota).toBeNull();
      expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).not.toMatch(/Fora do dia/);
    });

    it('com motivo, as outras regras continuam: data no passado é 422', async () => {
      await expect(service.agendar(7, { dataAgendada: '2026-01-05', periodo: 'tarde', motivoForaDaRota: 'Feriado' })).rejects.toThrow(/passado/);
    });

    it('422 para hoje quando o período já acabou (ex.: tarde, depois das 17h)', async () => {
      jest.useFakeTimers({ now: new Date('2026-11-18T22:00:00-03:00'), doNotFake: ['nextTick', 'setImmediate'] });
      try {
        // 18/11/2026 é quarta-feira, dia da rota do Centro.
        await expect(service.agendar(7, { dataAgendada: '2026-11-18', periodo: 'tarde' })).rejects.toThrow(/já passou/);
      } finally {
        jest.useRealTimers();
      }
    });

    it('para hoje, antes do fim do período, aceita', async () => {
      jest.useFakeTimers({ now: new Date('2026-11-18T10:00:00-03:00'), doNotFake: ['nextTick', 'setImmediate'] });
      try {
        await service.agendar(7, { dataAgendada: '2026-11-18', periodo: 'tarde' });
        expect(prisma.coleta.update).toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it('422 com data no passado', async () => {
      await expect(service.agendar(7, { dataAgendada: '2020-01-06', periodo: 'tarde' })).rejects.toThrow(/passado/);
    });

    it('409 ao agendar coleta cancelada', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'cancelada', localColeta: 'domiciliar', postoSelecionado: null, bairro: 'Centro' });
      await expect(service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde' })).rejects.toThrow(ConflictException);
    });

    it('422 se a doadora foi arquivada depois do pedido', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, statusCadastro: 'arquivado' });
      await expect(service.agendar(7, { dataAgendada: proximo(1), periodo: 'tarde' })).rejects.toThrow(/arquivado/);
    });

    it('404 se a coleta não existe', async () => {
      prisma.coleta.findUnique.mockResolvedValue(null);
      await expect(service.agendar(99, { dataAgendada: proximo(1), periodo: 'tarde' })).rejects.toThrow(NotFoundException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('criarVisita (equipe agenda a entrega do kit)', () => {
    it('cria já "agendada", seguindo a RN01', async () => {
      prisma.coleta.create.mockResolvedValue(coletaDoBanco({ tipo: 'entrega_kit', statusColeta: 'agendada' }));
      await service.criarVisita(2, { tipo: 'entrega_kit', localColeta: 'domiciliar', dataAgendada: proximo(3), periodo: 'tarde' });
      expect(prisma.coleta.create.mock.calls[0][0].data).toMatchObject({ tipo: 'entrega_kit', statusColeta: 'agendada' });
    });

    it('recado da equipe vai na notificação de confirmação', async () => {
      prisma.coleta.create.mockResolvedValue(coletaDoBanco({ tipo: 'entrega_kit', statusColeta: 'agendada' }));
      await service.criarVisita(2, { tipo: 'entrega_kit', localColeta: 'domiciliar', dataAgendada: proximo(3), periodo: 'tarde', recado: 'Vamos ligar antes de chegar.' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.mensagem).toMatch(/^Entrega do kit de coleta agendada para .*. Recado da equipe: Vamos ligar antes de chegar.$/);
    });

    it('422 para doadora que não está apta', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, statusAptidao: 'nao_apta' });
      await expect(service.criarVisita(2, { tipo: 'entrega_kit', localColeta: 'domiciliar', dataAgendada: proximo(3), periodo: 'tarde' })).rejects.toThrow(/aptas/);
    });
  });

  // ---------------------------------------------------------------------------
  describe('cancelar', () => {
    it('não apaga: muda para "cancelada" e avisa a doadora', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'agendada', dataAgendada: new Date(`${proximo(1)}T00:00:00Z`), periodo: 'tarde' });
      prisma.coleta.update.mockResolvedValue(coletaDoBanco({ statusColeta: 'cancelada' }));
      await service.cancelar(7);
      expect(prisma.coleta.update.mock.calls[0][0].data).toEqual({ statusColeta: 'cancelada' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.tipo).toBe('cancelamento');
    });

    it('409 se já foi realizada', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'realizada' });
      await expect(service.cancelar(7)).rejects.toThrow(ConflictException);
    });
  });

  describe('confirmar ("Posso nesse dia", decisão da autora)', () => {
    const agendada = { id: 7, doadoraId: 2, tipo: 'entrega_kit', statusColeta: 'agendada', dataAgendada: new Date(`${proximo(1)}T00:00:00Z`), periodo: 'tarde' };

    it('grava quando a doadora confirmou, sem mudar a data nem a situação', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada);
      prisma.coleta.update.mockResolvedValue(coletaDoBanco({ statusColeta: 'agendada', confirmadaEm: new Date() }));
      const coleta = await service.confirmar(7, MARIA);
      expect(Object.keys(prisma.coleta.update.mock.calls[0][0].data)).toEqual(['confirmadaEm']);
      expect(coleta.confirmadaPelaDoadora).toBe(true);
    });

    it('403 na visita de outra doadora; 409 se não está agendada', async () => {
      prisma.coleta.findUnique.mockResolvedValueOnce({ ...agendada, doadoraId: 5 });
      await expect(service.confirmar(7, MARIA)).rejects.toThrow(ForbiddenException);
      prisma.coleta.findUnique.mockResolvedValueOnce({ ...agendada, statusColeta: 'solicitada' });
      await expect(service.confirmar(7, MARIA)).rejects.toThrow(ConflictException);
      expect(prisma.coleta.update).not.toHaveBeenCalled();
    });
  });

  describe('pedirOutraData (a doadora não pode na data marcada)', () => {
    const agendada = { id: 7, doadoraId: 2, tipo: 'coleta_leite', statusColeta: 'agendada', dataAgendada: new Date(`${proximo(1)}T00:00:00Z`), periodo: 'tarde' };

    it('volta para "solicitada" sem data nem período e não cria notificação', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada);
      prisma.coleta.update.mockResolvedValue(coletaDoBanco());
      const coleta = await service.pedirOutraData(7, MARIA);
      const dados = prisma.coleta.update.mock.calls[0][0].data;
      expect(dados).toMatchObject({ statusColeta: 'solicitada', dataAgendada: null, periodo: null, confirmadaEm: null, motivoForaDaRota: null });
      // A equipe passa a ver "Pediu outra data" (decisão de 2026-11-20).
      expect(dados.pediuOutraDataEm).toBeInstanceOf(Date);
      expect(coleta.statusColeta).toBe('solicitada');
      expect(prisma.notificacao.create).not.toHaveBeenCalled();
    });

    it('403 na coleta de outra doadora, sem alterar nada', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ ...agendada, doadoraId: 5 });
      await expect(service.pedirOutraData(7, MARIA)).rejects.toThrow(ForbiddenException);
      expect(prisma.coleta.update).not.toHaveBeenCalled();
    });

    it('entrega do kit também pode pedir outra data (decisão da autora): volta para "solicitada"', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ ...agendada, tipo: 'entrega_kit' });
      prisma.coleta.update.mockResolvedValue(coletaDoBanco());
      await service.pedirOutraData(7, MARIA);
      const dados = prisma.coleta.update.mock.calls[0][0].data;
      expect(dados).toMatchObject({ statusColeta: 'solicitada', dataAgendada: null, periodo: null, confirmadaEm: null, motivoForaDaRota: null });
      // A equipe passa a ver "Pediu outra data" (decisão de 2026-11-20).
      expect(dados.pediuOutraDataEm).toBeInstanceOf(Date);
    });

    it.each(['solicitada', 'realizada', 'cancelada'])('409 se a coleta está %s', async (statusColeta) => {
      prisma.coleta.findUnique.mockResolvedValue({ ...agendada, statusColeta });
      await expect(service.pedirOutraData(7, MARIA)).rejects.toThrow(ConflictException);
      expect(prisma.coleta.update).not.toHaveBeenCalled();
    });

    it('404 se a coleta não existe', async () => {
      prisma.coleta.findUnique.mockResolvedValue(null);
      await expect(service.pedirOutraData(7, MARIA)).rejects.toThrow(NotFoundException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('registrar (UC12)', () => {
    const hoje = hojeNoBlh().toISOString().slice(0, 10);
    const leite: RegistrarColetaDto = { dataRealizada: hoje, volumeMl: 150, numeroFrasco: '001/10/26', tipoFrasco: 'vidro_nescafe', statusConformidade: 'conforme' };
    const agendada = (tipo: string) => ({ id: 7, doadoraId: 2, tipo, statusColeta: 'agendada' });

    beforeEach(() => prisma.coleta.update.mockResolvedValue(coletaDoBanco({ statusColeta: 'realizada' })));

    it('coleta de leite: grava o registro com resultado "aguardando" (o resultado é outro passo)', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada('coleta_leite'));
      await service.registrar(7, leite);

      const registro = prisma.registroColeta.create.mock.calls[0][0].data;
      expect(registro).toMatchObject({ coletaId: 7, volumeMl: 150, numeroFrasco: '001/10/26', resultadoLaboratorio: 'aguardando' });
      expect(registro.dataPasteurizacao).toBeUndefined();
      expect(prisma.coleta.update.mock.calls[0][0].data).toEqual({ statusColeta: 'realizada' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.tipo).toBe('agradecimento');
      // Frasco recolhido: a contagem dos 15 dias recomeça no próximo.
      expect(prisma.doadora.update.mock.calls[0][0]).toEqual({ where: { id: 2 }, data: { dataInicioFrasco: null } });
    });

    it('coleta de leite: 400 sem volume, frasco ou conformidade', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada('coleta_leite'));
      await expect(service.registrar(7, { dataRealizada: hoje })).rejects.toThrow(/volume/);
      await expect(service.registrar(7, { ...leite, numeroFrasco: null })).rejects.toThrow(/número do frasco/);
      await expect(service.registrar(7, { ...leite, statusConformidade: null })).rejects.toThrow(/conforme/);
    });

    it('coleta de leite: 400 se o descartado é maior que o coletado', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada('coleta_leite'));
      await expect(service.registrar(7, { ...leite, statusConformidade: 'descartado', volumeDescartadoMl: 200 })).rejects.toThrow(/maior que o volume/);
    });

    it('entrega de kit: registra SEM dados de leite (nada é exigido) e avisa "kit entregue"', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada('entrega_kit'));
      await service.registrar(7, { dataRealizada: hoje });

      const registro = prisma.registroColeta.create.mock.calls[0][0].data;
      expect(registro).not.toHaveProperty('volumeMl');
      expect(registro).not.toHaveProperty('resultadoLaboratorio');
      expect(prisma.notificacao.create.mock.calls[0][0].data.tipo).toBe('kit_entregue');
      expect(prisma.doadora.update).not.toHaveBeenCalled();
    });

    it('entrega de kit: 400 se vierem dados de leite', async () => {
      prisma.coleta.findUnique.mockResolvedValue(agendada('entrega_kit'));
      await expect(service.registrar(7, { dataRealizada: hoje, volumeMl: 100 })).rejects.toThrow(/kit não tem dados de leite/);
    });

    it('409 se a coleta ainda não foi agendada', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ ...agendada('coleta_leite'), statusColeta: 'solicitada' });
      await expect(service.registrar(7, leite)).rejects.toThrow(ConflictException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('registrarResultado (UC17, depois da coleta)', () => {
    const registro = (tipo: string, resultadoLaboratorio = 'aguardando', statusAptidao = 'apta') => ({
      coletaId: 7,
      dataRealizada: new Date('2026-10-05T15:00:00Z'),
      resultadoLaboratorio,
      coleta: { tipo, doadoraId: 2, doadora: { statusAptidao } },
    });

    beforeEach(() => prisma.coleta.findUniqueOrThrow.mockResolvedValue(coletaDoBanco({ statusColeta: 'realizada' })));

    it('grava o resultado e a data da pasteurização, e avisa a doadora', async () => {
      prisma.registroColeta.findUnique.mockResolvedValue(registro('coleta_leite'));
      await service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-06' });

      expect(prisma.registroColeta.update.mock.calls[0][0].data).toMatchObject({ resultadoLaboratorio: 'aproveitado' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.tipo).toBe('resultado_laboratorio');
    });

    it('corrigir só a data (mesmo resultado) não manda aviso repetido', async () => {
      prisma.registroColeta.findUnique.mockResolvedValue(registro('coleta_leite', 'aproveitado'));
      await service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-06' });
      expect(prisma.notificacao.create).not.toHaveBeenCalled();
    });

    it('400 se a pasteurização é antes da coleta', async () => {
      prisma.registroColeta.findUnique.mockResolvedValue(registro('coleta_leite'));
      await expect(service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-01' })).rejects.toThrow(BadRequestException);
    });

    it('exames a atualizar: 422 para "aproveitado" enquanto a doadora não está apta; o descarte é permitido', async () => {
      prisma.registroColeta.findUnique.mockResolvedValue(registro('coleta_leite', 'aguardando', 'pendente'));
      await expect(service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-06' })).rejects.toThrow(/exames atualizados/);
      expect(prisma.registroColeta.update).not.toHaveBeenCalled();

      await service.registrarResultado(3, { resultadoLaboratorio: 'descartado', dataPasteurizacao: '2026-10-06' });
      expect(prisma.registroColeta.update.mock.calls[0][0].data).toMatchObject({ resultadoLaboratorio: 'descartado' });
    });

    it('422 em entrega de kit (não tem leite para analisar)', async () => {
      prisma.registroColeta.findUnique.mockResolvedValue(registro('entrega_kit'));
      await expect(service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-06' })).rejects.toThrow(UnprocessableEntityException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('rotaDaDoadora (para a tela mostrar quando a equipe passa)', () => {
    it('usa a mesma regra da RN01 pelo bairro do cadastro', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, bairro: 'Povo Novo' });
      const rota = await service.rotaDaDoadora(MARIA);
      expect(rota).toMatchObject({ domiciliar: { dias: [5], periodo: 'manha' }, motivo: null });
    });

    it('fora de Rio Grande: sem rota em casa, com o motivo', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, cidade: 'Pelotas/RS' });
      const rota = await service.rotaDaDoadora(MARIA);
      expect(rota.domiciliar).toBeNull();
      expect(rota.motivo).toMatch(/só em Rio Grande/);
    });

    it('sem bairro no cadastro: pede para completar', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ ...CADASTRO_OK, bairro: null });
      expect((await service.rotaDaDoadora(MARIA)).motivo).toMatch(/Complete o endereço/);
    });
  });

  // ---------------------------------------------------------------------------
  describe('acesso da doadora', () => {
    it('listar: a doadora vê só as dela, mesmo pedindo outro doadoraId', async () => {
      prisma.coleta.count.mockResolvedValue(0);
      prisma.coleta.findMany.mockResolvedValue([]);
      await service.listar({ doadoraId: 99, page: 1, pageSize: 20 }, MARIA);
      expect(prisma.coleta.findMany.mock.calls[0][0].where.doadoraId).toBe(2);
    });

    it('listar: a equipe pode filtrar por doadora e por bairro', async () => {
      prisma.coleta.count.mockResolvedValue(0);
      prisma.coleta.findMany.mockResolvedValue([]);
      await service.listar({ doadoraId: 99, bairro: 'centro', page: 1, pageSize: 20 }, EQUIPE);
      expect(prisma.coleta.findMany.mock.calls[0][0].where).toMatchObject({ doadoraId: 99, bairro: { contains: 'centro', mode: 'insensitive' } });
    });

    it('buscar: 403 na coleta de outra doadora', async () => {
      prisma.coleta.findUnique.mockResolvedValue(coletaDoBanco({ doadoraId: 5 }));
      await expect(service.buscar(7, MARIA)).rejects.toThrow(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------------
  describe('decisões da autora em 2026-11-23 (auditoria)', () => {
    const visitaKit = { tipo: 'entrega_kit' as const, localColeta: 'domiciliar' as const, dataAgendada: proximo(3), periodo: 'tarde' as const };
    const visitaLeite = { ...visitaKit, tipo: 'coleta_leite' as const, quantidadeFrascos: 2 };

    it('equipe: coleta de leite só com o kit já entregue (422 sem kit, sem criar nada)', async () => {
      prisma.coleta.findFirst.mockResolvedValueOnce(null); // nenhum kit entregue
      await expect(service.criarVisita(2, visitaLeite)).rejects.toThrow(/ainda não recebeu o kit/);
      expect(prisma.coleta.create).not.toHaveBeenCalled();
    });

    it('equipe: não cria visita do mesmo tipo com outra em aberto (409), conferindo dentro da trava', async () => {
      prisma.coleta.findFirst.mockResolvedValueOnce({ id: 40 }); // já há entrega de kit em aberto
      await expect(service.criarVisita(2, visitaKit)).rejects.toThrow(ConflictException);
      expect(prisma.$queryRaw).toHaveBeenCalled(); // trava a doadora antes de conferir
      expect(prisma.coleta.findFirst.mock.calls[0][0].where).toMatchObject({ doadoraId: 2, tipo: 'entrega_kit', statusColeta: { in: ['solicitada', 'agendada'] } });
      expect(prisma.coleta.create).not.toHaveBeenCalled();
      expect(prisma.notificacao.create).not.toHaveBeenCalled();
    });

    it('equipe: com kit entregue e sem coleta em aberto, agenda a coleta de leite e avisa', async () => {
      prisma.coleta.findFirst.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null);
      prisma.coleta.create.mockResolvedValue(coletaDoBanco({ statusColeta: 'agendada' }));
      await service.criarVisita(2, visitaLeite);
      expect(prisma.coleta.create.mock.calls[0][0].data).toMatchObject({ tipo: 'coleta_leite', statusColeta: 'agendada' });
      expect(prisma.notificacao.create.mock.calls[0][0].data.tipo).toBe('confirmacao');
    });

    it('registro: 400 com data anterior ao dia em que a visita foi pedida', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'entrega_kit', statusColeta: 'agendada', criadoEm: new Date('2026-10-06T15:00:00Z') });
      await expect(service.registrar(7, { dataRealizada: '2026-10-05' })).rejects.toThrow(/anterior ao dia em que a visita foi pedida \(06\/10\)/);
      expect(prisma.registroColeta.create).not.toHaveBeenCalled();
    });

    it('registro: no próprio dia do pedido é aceito', async () => {
      prisma.coleta.findUnique.mockResolvedValue({ id: 7, doadoraId: 2, tipo: 'entrega_kit', statusColeta: 'agendada', criadoEm: new Date('2026-10-06T15:00:00Z') });
      prisma.coleta.update.mockResolvedValue(coletaDoBanco({ tipo: 'entrega_kit', statusColeta: 'realizada' }));
      await service.registrar(7, { dataRealizada: '2026-10-06' });
      expect(prisma.registroColeta.create).toHaveBeenCalled();
    });

    it('laboratório: frasco descartado na coleta não vira "aproveitado" (422); o descarte segue aceito', async () => {
      const descartado = { coletaId: 7, dataRealizada: new Date('2026-10-05T15:00:00Z'), resultadoLaboratorio: 'aguardando', statusConformidade: 'descartado', coleta: { tipo: 'coleta_leite', doadoraId: 2, doadora: { statusAptidao: 'apta' } } };
      prisma.registroColeta.findUnique.mockResolvedValue(descartado);
      prisma.coleta.findUniqueOrThrow.mockResolvedValue(coletaDoBanco({ statusColeta: 'realizada' }));
      await expect(service.registrarResultado(3, { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: '2026-10-06' })).rejects.toThrow(/descartado na coleta/);
      await service.registrarResultado(3, { resultadoLaboratorio: 'descartado', dataPasteurizacao: '2026-10-06' });
      expect(prisma.registroColeta.update.mock.calls[0][0].data).toMatchObject({ resultadoLaboratorio: 'descartado' });
    });
  });
});
