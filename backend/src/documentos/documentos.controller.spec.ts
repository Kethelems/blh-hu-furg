import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { criarValidationPipe } from '../common/pipes/validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Integração das rotas de documentos: upload multipart de verdade (como o celular envia),
 * download do arquivo e permissões por perfil. Só o banco é simulado.
 */
describe('Rotas de documentos e aptidão (integração)', () => {
  let app: INestApplication;
  let url: string;
  let tokenEquipe: string;
  let tokenMaria: string;

  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

  const prisma = {
    doadora: { findUnique: jest.fn(), update: jest.fn() },
    documentoExame: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    mensagem: { create: jest.fn() },
    notificacao: { create: jest.fn() },
    $transaction: jest.fn(),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  const enviar = (doadoraId: number, token: string, conteudo: Uint8Array, tipoDocumento = 'exame_laboratorial', nome = 'exame.png') => {
    const formulario = new FormData();
    formulario.append('tipoDocumento', tipoDocumento);
    formulario.append('arquivo', new Blob([conteudo.slice()]), nome); // slice(): cópia com o tipo que o Blob aceita
    return fetch(`${url}/doadoras/${doadoraId}/documentos`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formulario });
  };
  const patch = (rota: string, token: string, corpo: unknown) =>
    fetch(`${url}${rota}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'segredo-de-teste-com-mais-de-32-caracteres';
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue(prisma).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(criarValidationPipe());
    await app.listen(0);
    url = await app.getUrl();
    const jwt = app.get(JwtService);
    tokenEquipe = await jwt.signAsync({ sub: 1, perfil: 'equipe' });
    tokenMaria = await jwt.signAsync({ sub: 2, perfil: 'doadora' });
  });

  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    // Guard (status do cadastro) e checagens do Service usam findUnique de doadora.
    prisma.doadora.findUnique.mockResolvedValue({ id: 2, statusCadastro: 'ativo', matricula: null });
  });

  it('doadora envia foto do próprio exame → 201, sem devolver o conteúdo', async () => {
    prisma.documentoExame.create.mockResolvedValue({ id: 10, doadoraId: 2, tipoDocumento: 'exame_laboratorial', dataEnvio: new Date(), statusAnalise: 'pendente' });

    const resposta = await enviar(2, tokenMaria, PNG);
    const corpo = await resposta.json();

    expect(resposta.status).toBe(201);
    expect(corpo.data).toMatchObject({ id: 10, statusAnalise: 'pendente' });
    expect(corpo.data).not.toHaveProperty('arquivo');
  });

  it('arquivo acima de 10 MB → 413 com mensagem em português (cortado já na leitura)', async () => {
    const grande = new Uint8Array(10 * 1024 * 1024 + 1);
    grande.set(PNG);
    const resposta = await enviar(2, tokenMaria, grande);

    expect(resposta.status).toBe(413);
    expect(await resposta.json()).toEqual({
      statusCode: 413,
      error: 'PAYLOAD_TOO_LARGE',
      message: 'O arquivo enviado é maior do que o permitido (máximo de 10 MB).',
    });
    expect(prisma.documentoExame.create).not.toHaveBeenCalled();
  });

  it('arquivo de texto com nome .pdf → 400 (formato não aceito)', async () => {
    const resposta = await enviar(2, tokenMaria, new TextEncoder().encode('isto não é um pdf'), 'outro', 'exame.pdf');
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).message).toContain('Formato não aceito');
  });

  it('tipo de documento fora do enum → 400', async () => {
    const resposta = await enviar(2, tokenMaria, PNG, 'receita');
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).message).toContain('Tipo de documento inválido');
  });

  it('doadora enviando para o cadastro de outra → 403', async () => {
    expect((await enviar(3, tokenMaria, PNG)).status).toBe(403);
  });

  it('download devolve o arquivo com o tipo certo e sem cache (dado de saúde)', async () => {
    prisma.documentoExame.findUnique.mockResolvedValue({ id: 10, doadoraId: 2, tipoDocumento: 'exame_laboratorial', arquivo: PNG });

    const resposta = await fetch(`${url}/documentos/10/arquivo`, { headers: { Authorization: `Bearer ${tokenEquipe}` } });

    expect(resposta.status).toBe(200);
    expect(resposta.headers.get('content-type')).toBe('image/png');
    expect(resposta.headers.get('cache-control')).toBe('no-store');
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(PNG);
  });

  it.each([
    ['analisar documento', '/documentos/10/analisar', { statusAnalise: 'analisado' }],
    ['definir aptidão', '/doadoras/2/aptidao', { statusAptidao: 'apta', matricula: '0142' }],
  ])('doadora tentando %s (rota da equipe) → 403', async (_acao, rota, corpo) => {
    const resposta = await patch(rota, tokenMaria, corpo);
    expect(resposta.status).toBe(403);
    expect(prisma.documentoExame.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('equipe marca não apta sem motivo → 400 explicando que o motivo vai para a doadora', async () => {
    const resposta = await patch('/doadoras/2/aptidao', tokenEquipe, { statusAptidao: 'nao_apta' });
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).message).toContain('enviado à doadora como mensagem');
  });
});
