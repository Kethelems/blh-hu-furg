import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { prepararBancoDeTeste } from './banco-de-teste';

/**
 * Teste de ponta a ponta: a API inteira (guards, validação, Services, Prisma) num banco de verdade,
 * só de teste, seguindo a jornada de uma doadora do cadastro à doação e ao arquivamento.
 * Rodar com: npm run test:e2e (no backend). Os passos dependem um do outro e rodam em ordem.
 */

// O banco precisa ser trocado antes de importar a API: o PrismaService lê DATABASE_URL ao ser criado.
prepararBancoDeTeste();
/* eslint-disable @typescript-eslint/no-require-imports */
const { AppModule } = require('../src/app.module') as typeof import('../src/app.module');
const { criarValidationPipe } = require('../src/common/pipes/validation.pipe') as typeof import('../src/common/pipes/validation.pipe');
const { GeocodificacaoService } = require('../src/doadoras/geocodificacao.service') as typeof import('../src/doadoras/geocodificacao.service');
/* eslint-enable @typescript-eslint/no-require-imports */

// ---------------------------------------------------------------------------
// Datas no fuso do BLH, calculadas a partir de hoje: o teste funciona em qualquer dia.

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()); // AAAA-MM-DD
const MES = HOJE.slice(0, 7);

/** Próximo dia (a partir de amanhã) que cai no dia da semana pedido (0 = domingo). */
function proximo(diaDaSemana: number): string {
  const data = new Date(`${HOJE}T00:00:00Z`);
  do data.setUTCDate(data.getUTCDate() + 1);
  while (data.getUTCDay() !== diaDaSemana);
  return data.toISOString().slice(0, 10);
}
const PROXIMA_SEGUNDA = proximo(1);
const PROXIMA_SEXTA = proximo(5);

// ---------------------------------------------------------------------------
// Pedidos HTTP como o app faz.

let app: INestApplication;
let base: string;
const prisma = new PrismaClient();

interface Resposta {
  status: number;
  corpo: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

async function pedir(metodo: string, caminho: string, opcoes: { token?: string; corpo?: unknown; form?: FormData } = {}): Promise<Resposta> {
  const cabecalhos: Record<string, string> = {};
  if (opcoes.token) cabecalhos.Authorization = `Bearer ${opcoes.token}`;
  if (opcoes.corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers: cabecalhos,
    body: opcoes.form ?? (opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined),
  });
  const texto = await resposta.text();
  return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null };
}

/** Confere o status e, se vier outro, mostra o corpo (o erro da API diz o motivo). */
function esperar(resposta: Resposta, status: number) {
  if (resposta.status !== status) throw new Error(`Esperava ${status}, veio ${resposta.status}: ${JSON.stringify(resposta.corpo)}`);
  return resposta.corpo;
}

/** Erros seguem sempre { statusCode, error, message }, em português (convenções técnicas). */
function erroPadrao(resposta: Resposta, status: number, trecho: string) {
  esperar(resposta, status);
  expect(resposta.corpo).toEqual({ statusCode: status, error: expect.any(String), message: expect.stringContaining(trecho) });
}

const fichaDaDoadora = (dados: { nome: string; email: string; cpf: string }) => ({
  ...dados,
  senha: 'senhaDeTeste123',
  dataNascimento: '1995-05-20',
  telefone: '53999998888',
  aguaEncanada: true,
  redeEsgoto: true,
  possuiFreezer: true,
  energiaEletrica: true,
  endereco: 'Rua General Neto, 100',
  bairro: 'Centro',
  cidade: 'Rio Grande/RS',
});

// ---------------------------------------------------------------------------

describe('Jornada completa da doadora (e2e, banco de teste)', () => {
  const EQUIPE_EMAIL = 'equipe.teste@blh.local';
  const EQUIPE_SENHA = randomUUID(); // gerada na hora: nenhuma senha real é usada

  let tokenEquipe: string;
  let tokenDoadora: string;
  let doadoraId: number;
  let coletaLeiteId: number;
  let registroId: number;

  beforeAll(async () => {
    await prisma.usuario.create({
      data: { nome: 'Equipe BLH (teste)', email: EQUIPE_EMAIL, senhaHash: await bcrypt.hash(EQUIPE_SENHA, 10), tipo: 'equipe', profissionalBlh: { create: {} } },
    });

    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      // A distância usa um serviço externo de mapas: fora do teste, para não depender da internet.
      .overrideProvider(GeocodificacaoService)
      .useValue({ calcularDistanciaKm: async () => 2.5 })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(criarValidationPipe()); // o mesmo do main.ts
    await app.listen(0);
    base = await app.getUrl();
    base = base.replace('[::1]', 'localhost');
  });

  afterAll(async () => {
    await app?.close();
    await prisma.$disconnect();
  });

  it('1. a equipe entra com e-mail e senha', async () => {
    const corpo = esperar(await pedir('POST', '/auth/login', { corpo: { emailOuCpf: EQUIPE_EMAIL, senha: EQUIPE_SENHA } }), 200); // login não cria nada: 200
    expect(corpo.data.usuario.perfil).toBe('equipe');
    tokenEquipe = corpo.data.token;
  });

  it('2. a doadora se cadastra; a matrícula fica vazia até a aprovação', async () => {
    const corpo = esperar(await pedir('POST', '/auth/cadastro', { corpo: fichaDaDoadora({ nome: 'Maria Teste', email: 'maria.e2e@email.com', cpf: '529.982.247-25' }) }), 201);
    tokenDoadora = corpo.data.token;
    doadoraId = corpo.data.usuario.id;

    const doadora = await prisma.doadora.findUniqueOrThrow({ where: { id: doadoraId } });
    expect(doadora.matricula).toBeNull();
    expect(doadora.statusCadastro).toBe('ativo');
    expect(doadora.statusAptidao).toBe('pendente');
  });

  it('3. dados inválidos voltam 400 no formato padrão, em português', async () => {
    erroPadrao(await pedir('POST', '/auth/cadastro', { corpo: fichaDaDoadora({ nome: 'Outra', email: 'outra@email.com', cpf: '111.111.111-11' }) }), 400, 'CPF');
  });

  it('4. a doadora envia o exame (PDF)', async () => {
    const form = new FormData();
    form.append('tipoDocumento', 'exame_laboratorial');
    form.append('arquivo', new Blob([Buffer.from('%PDF-1.4\n% exame de teste\n%%EOF')], { type: 'application/pdf' }), 'exame.pdf');
    esperar(await pedir('POST', `/doadoras/${doadoraId}/documentos`, { token: tokenDoadora, form }), 201);
  });

  it('5. permissão no backend: doadora não aprova a si mesma; outra doadora não vê o histórico de saúde', async () => {
    erroPadrao(await pedir('PATCH', `/doadoras/${doadoraId}/aptidao`, { token: tokenDoadora, corpo: { statusAptidao: 'apta', matricula: 'X1' } }), 403, '');

    const outra = esperar(await pedir('POST', '/auth/cadastro', { corpo: fichaDaDoadora({ nome: 'Joana Teste', email: 'joana.e2e@email.com', cpf: '111.444.777-35' }) }), 201);
    erroPadrao(await pedir('GET', `/doadoras/${doadoraId}/historico-saude`, { token: outra.data.token }), 403, '');
    erroPadrao(await pedir('GET', `/doadoras/${doadoraId}/historico-saude`), 401, '');
  });

  it('6. a equipe aprova com matrícula e a doadora é notificada', async () => {
    const corpo = esperar(await pedir('PATCH', `/doadoras/${doadoraId}/aptidao`, { token: tokenEquipe, corpo: { statusAptidao: 'apta', matricula: 'E2E-001' } }), 200);
    expect(corpo.data.matricula).toBe('E2E-001');
    expect(corpo.data.statusAptidao).toBe('apta');
    expect(corpo.data.statusCadastro).toBe('ativo'); // campos independentes

    const notificacoes = esperar(await pedir('GET', '/notificacoes', { token: tokenDoadora }), 200);
    expect(notificacoes.data.map((n: { tipo: string }) => n.tipo)).toContain('cadastro_aprovado');
  });

  it('7. sem kit, a doadora ainda não pode avisar que tem leite (422)', async () => {
    erroPadrao(await pedir('POST', '/coletas', { token: tokenDoadora, corpo: { localColeta: 'domiciliar', quantidadeFrascos: 2 } }), 422, 'kit');
  });

  it('8. RN01: entrega do kit fora da rota do Centro é 422; segunda à tarde é aceita, com recado', async () => {
    const fora = { tipo: 'entrega_kit', localColeta: 'domiciliar', dataAgendada: PROXIMA_SEXTA, periodo: 'tarde' };
    erroPadrao(await pedir('POST', `/doadoras/${doadoraId}/coletas`, { token: tokenEquipe, corpo: fora }), 422, 'fora da rota');

    const dentro = { ...fora, dataAgendada: PROXIMA_SEGUNDA, recado: 'Deixe o portão aberto, por favor.' };
    const kit = esperar(await pedir('POST', `/doadoras/${doadoraId}/coletas`, { token: tokenEquipe, corpo: dentro }), 201);
    expect(kit.data.statusColeta).toBe('agendada');

    const notificacoes = esperar(await pedir('GET', '/notificacoes', { token: tokenDoadora }), 200);
    expect(notificacoes.data.some((n: { mensagem: string }) => n.mensagem.includes('Recado da equipe: Deixe o portão aberto'))).toBe(true);

    // A equipe registra a entrega do kit (sem dados de leite).
    esperar(await pedir('POST', `/coletas/${kit.data.id}/registrar`, { token: tokenEquipe, corpo: { dataRealizada: HOJE } }), 201);
  });

  it('9. com o kit, a doadora avisa que tem leite; um segundo pedido em aberto é 409', async () => {
    const pedido = esperar(await pedir('POST', '/coletas', { token: tokenDoadora, corpo: { localColeta: 'domiciliar', quantidadeFrascos: 3, observacoes: 'Prefiro que liguem antes.' } }), 201);
    expect(pedido.data.statusColeta).toBe('solicitada');
    coletaLeiteId = pedido.data.id;

    erroPadrao(await pedir('POST', '/coletas', { token: tokenDoadora, corpo: { localColeta: 'domiciliar', quantidadeFrascos: 1 } }), 409, 'coleta em aberto');
  });

  it('10. a equipe agenda (a observação da doadora é mantida) e registra a coleta de leite', async () => {
    const agendada = esperar(await pedir('PATCH', `/coletas/${coletaLeiteId}/agendar`, { token: tokenEquipe, corpo: { dataAgendada: PROXIMA_SEGUNDA, periodo: 'tarde', recado: 'Até segunda!' } }), 200);
    expect(agendada.data.observacoes).toBe('Prefiro que liguem antes.');

    const registro = { dataRealizada: HOJE, volumeMl: 150, numeroFrasco: 'F-01', tipoFrasco: 'vidro_nescafe', statusConformidade: 'conforme', freezer: 'freezer1', gaveta: 'gaveta1' };
    const realizada = esperar(await pedir('POST', `/coletas/${coletaLeiteId}/registrar`, { token: tokenEquipe, corpo: registro }), 201);
    expect(realizada.data.statusColeta).toBe('realizada');
    registroId = realizada.data.registro.id;
  });

  it('11. o laboratório aprova o leite e a doadora é avisada', async () => {
    esperar(await pedir('PATCH', `/registros-coleta/${registroId}/resultado`, { token: tokenEquipe, corpo: { resultadoLaboratorio: 'aproveitado', dataPasteurizacao: HOJE } }), 200);
    const notificacoes = esperar(await pedir('GET', '/notificacoes', { token: tokenDoadora }), 200);
    const tipos = notificacoes.data.map((n: { tipo: string }) => n.tipo);
    expect(tipos).toEqual(expect.arrayContaining(['kit_entregue', 'agradecimento', 'resultado_laboratorio']));
  });

  it('12. indicadores, meta e relatório da rota contam as duas visitas de hoje', async () => {
    const indicadores = esperar(await pedir('GET', `/indicadores/coletas?dataInicio=${HOJE}&dataFim=${HOJE}`, { token: tokenEquipe }), 200);
    expect(indicadores.data).toMatchObject({ atendimentos: 2, coletasLeite: 1, entregasKit: 1, volumeColetadoMl: 150 });

    esperar(await pedir('PUT', `/metas/${MES}`, { token: tokenEquipe, corpo: { litrosMeta: 1 } }), 200);
    const resumo = esperar(await pedir('GET', `/indicadores/resumo?mes=${MES}`, { token: tokenEquipe }), 200);
    expect(resumo.data.meta).toEqual({ litros: 1, percentualAtingido: 15 }); // 150 ml de 1 L

    const rota = esperar(await pedir('GET', `/relatorios-rota/sugestao?data=${HOJE}`, { token: tokenEquipe }), 200);
    expect(rota.data).toEqual({ data: HOJE, totalVisitasEfetuadas: 2, volumeTotalLeiteMl: 150 });

    // A doadora vê só a meta e o total do BLH; os indicadores são da equipe.
    erroPadrao(await pedir('GET', `/indicadores/coletas?dataInicio=${HOJE}&dataFim=${HOJE}`, { token: tokenDoadora }), 403, '');
  });

  it('13. mensagens nos dois sentidos', async () => {
    esperar(await pedir('POST', `/doadoras/${doadoraId}/mensagens`, { token: tokenDoadora, corpo: { conteudo: 'Obrigada pela visita!' } }), 201);
    const naoLidas = esperar(await pedir('GET', '/mensagens/nao-lidas', { token: tokenEquipe }), 200);
    expect(naoLidas.data).toEqual({ mensagens: 1, conversas: 1 });

    esperar(await pedir('POST', `/doadoras/${doadoraId}/mensagens`, { token: tokenEquipe, corpo: { conteudo: 'Nós que agradecemos!' } }), 201);
    const conversa = esperar(await pedir('GET', `/doadoras/${doadoraId}/mensagens`, { token: tokenDoadora }), 200);
    expect(conversa.data.map((m: { conteudo: string }) => m.conteudo)).toEqual(['Obrigada pela visita!', 'Nós que agradecemos!']);

    const notificacoes = esperar(await pedir('GET', '/notificacoes', { token: tokenDoadora }), 200);
    expect(notificacoes.data.map((n: { tipo: string }) => n.tipo)).toContain('nova_mensagem');
  });

  it('14. certificado (equipe), resumo das doações (doadora) e banner da campanha', async () => {
    const certificado = esperar(await pedir('GET', `/doadoras/${doadoraId}/certificado`, { token: tokenEquipe }), 200);
    expect(certificado.data).toMatchObject({ nome: 'Maria Teste', matricula: 'E2E-001', doacoes: 1, volumeTotalMl: 150 });

    const resumo = esperar(await pedir('GET', `/doadoras/${doadoraId}/doacoes/resumo`, { token: tokenDoadora }), 200);
    expect(resumo.data).toMatchObject({ doacoes: 1, volumeTotalMl: 150 });

    esperar(await pedir('POST', '/banner', { token: tokenEquipe, corpo: { texto: 'Doe leite, doe vida!' } }), 201);
    const banner = esperar(await pedir('GET', '/banner', { token: tokenDoadora }), 200);
    expect(banner.data.texto).toBe('Doe leite, doe vida!');
  });

  it('15. a doadora inativa o cadastro: não entra mais, mas nada é excluído', async () => {
    esperar(await pedir('PATCH', `/doadoras/${doadoraId}/arquivar`, { token: tokenDoadora }), 200);
    // 403 com o código fixo CADASTRO_INATIVO, a única exceção do formato de erro
    // (docs/convencoes-tecnicas.md): é ele que faz o app encerrar a sessão.
    const login = await pedir('POST', '/auth/login', { corpo: { emailOuCpf: 'maria.e2e@email.com', senha: 'senhaDeTeste123' } });
    esperar(login, 403);
    expect(login.corpo).toEqual({ statusCode: 403, error: expect.any(String), message: expect.any(String), codigo: 'CADASTRO_INATIVO' });

    const doadora = await prisma.doadora.findUniqueOrThrow({ where: { id: doadoraId }, include: { coletas: true } });
    expect(doadora.statusCadastro).toBe('arquivado');
    expect(doadora.matricula).toBe('E2E-001'); // matrícula e histórico preservados
    expect(doadora.coletas).toHaveLength(2);
  });
});
