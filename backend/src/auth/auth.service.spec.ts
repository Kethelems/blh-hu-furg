import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { MENSAGEM_CADASTRO_INATIVO } from '../common/guards/jwt-auth.guard';
import { DoadorasService } from '../doadoras/doadoras.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, MENSAGEM_CONTA_DO_GOOGLE, MENSAGEM_CONTA_SEM_GOOGLE, MENSAGEM_CREDENCIAIS_INVALIDAS, MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE } from './auth.service';
import { CadastroDto } from './dto/cadastro.dto';
import { GoogleService, MENSAGEM_GOOGLE_INVALIDO } from './google.service';

const jwt = new JwtService({ secret: 'segredo-de-teste-com-mais-de-32-caracteres', signOptions: { expiresIn: '1h' } });

function criarPrismaFalso() {
  return {
    usuario: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), updateMany: jest.fn() },
    doadora: { findUnique: jest.fn() },
  };
}

const dadosCadastro: CadastroDto = {
  nome: 'Maria da Silva',
  email: 'maria@email.com',
  senha: 'senhaSegura123',
  cpf: '52998224725',
  dataNascimento: '1995-04-20',
  aguaEncanada: true,
  redeEsgoto: true,
  possuiFreezer: true,
  energiaEletrica: true,
};

const doadoraNoBanco = {
  id: 1,
  nome: 'Maria da Silva',
  email: 'maria@email.com',
  telefone: null,
  doadora: { cpf: '52998224725', matricula: null, statusCadastro: 'ativo', statusAptidao: 'pendente' },
  profissionalBlh: null,
};

describe('AuthService', () => {
  let prisma: ReturnType<typeof criarPrismaFalso>;
  let doadoras: { criar: jest.Mock };
  let google: { verificar: jest.Mock };
  let service: AuthService;
  let senhaHash: string;

  beforeAll(async () => {
    senhaHash = await bcrypt.hash('senhaSegura123', 4); // custo baixo só para o teste ser rápido
  });

  beforeEach(() => {
    prisma = criarPrismaFalso();
    doadoras = { criar: jest.fn() };
    // O Google é simulado: a conferência real do token é responsabilidade da biblioteca do Google.
    google = { verificar: jest.fn().mockResolvedValue({ sub: 'google-123', email: 'maria@email.com', nome: 'Maria da Silva' }) };
    service = new AuthService(prisma as unknown as PrismaService, jwt, doadoras as unknown as DoadorasService, google as unknown as GoogleService);
  });

  describe('cadastrar', () => {
    // A criação da doadora é testada em doadoras.service.spec; aqui, só o hash e a sessão.
    it('entrega a ficha ao DoadorasService com a senha só como hash bcrypt, e já devolve token', async () => {
      doadoras.criar.mockResolvedValue(1);
      prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadoraNoBanco);

      const sessao = await service.cadastrar(dadosCadastro);

      const [ficha, hashRecebido] = doadoras.criar.mock.calls[0];
      expect(ficha).not.toHaveProperty('senha'); // a senha pura não segue adiante
      expect(hashRecebido).not.toBe('senhaSegura123');
      await expect(bcrypt.compare('senhaSegura123', hashRecebido)).resolves.toBe(true);

      expect(sessao.usuario.perfil).toBe('doadora');
      expect(await jwt.verifyAsync(sessao.token)).toMatchObject({ sub: 1, perfil: 'doadora' });
    });

    it('conflito (e-mail/CPF já cadastrado) chega ao cliente como 409, sem abrir sessão', async () => {
      doadoras.criar.mockRejectedValue(new ConflictException('Este CPF já está cadastrado.'));

      await expect(service.cadastrar(dadosCadastro)).rejects.toThrow(ConflictException);
      expect(prisma.usuario.findUniqueOrThrow).not.toHaveBeenCalled();
    });
  });

  describe('cadastrar com conta Google (RF27)', () => {
    const comGoogle = (dados: Partial<CadastroDto> = {}) => ({ ...dadosCadastro, senha: undefined, googleIdToken: 'token-do-google', ...dados });

    it('e-mail igual ao da conta Google: cria a conta sem senha (senha_hash nula)', async () => {
      doadoras.criar.mockResolvedValue(1);
      prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadoraNoBanco);

      const sessao = await service.cadastrar(comGoogle());

      const [ficha, hashRecebido, googleSub] = doadoras.criar.mock.calls[0];
      expect(hashRecebido).toBeNull();
      expect(googleSub).toBe('google-123'); // a conta fica ligada ao id fixo do Google
      expect(ficha).not.toHaveProperty('googleIdToken');
      expect(sessao.token).toEqual(expect.any(String));
    });

    it('400 com o e-mail de outra pessoa, sem criar nada', async () => {
      await expect(service.cadastrar(comGoogle({ email: 'outra@email.com' }))).rejects.toBeInstanceOf(BadRequestException);
      expect(doadoras.criar).not.toHaveBeenCalled();
    });

    it('token do Google recusado: 401, sem criar nada', async () => {
      google.verificar.mockRejectedValue(new UnauthorizedException(MENSAGEM_GOOGLE_INVALIDO));
      await expect(service.cadastrar(comGoogle())).rejects.toBeInstanceOf(UnauthorizedException);
      expect(doadoras.criar).not.toHaveBeenCalled();
    });
  });

  describe('entrarComGoogle (RF27)', () => {
    it('conta criada com o Google: abre a sessão, procurando pelo id do Google e não pelo e-mail', async () => {
      prisma.usuario.findUnique.mockResolvedValue(doadoraNoBanco);
      const resposta = await service.entrarComGoogle('token');
      expect(resposta.novoCadastro).toBe(false);
      expect(await jwt.verifyAsync(resposta.token!)).toMatchObject({ sub: 1, perfil: 'doadora' });
      expect(prisma.usuario.findUnique.mock.calls[0][0].where).toEqual({ googleSub: 'google-123' });
    });

    it('403 quando o e-mail tem cadastro que não foi criado com o Google (ex.: feito pela equipe)', async () => {
      // Sem isso, um e-mail digitado errado no cadastro presencial daria a conta ao dono dele no Google.
      prisma.usuario.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 });
      await expect(service.entrarComGoogle('token')).rejects.toThrow(MENSAGEM_CONTA_SEM_GOOGLE);
      expect(prisma.usuario.findUnique.mock.calls[1][0].where).toEqual({ email: 'maria@email.com' });
    });

    it('e-mail sem cadastro: devolve nome e e-mail para abrir o cadastro, sem token', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      expect(await service.entrarComGoogle('token')).toEqual({ novoCadastro: true, nome: 'Maria da Silva', email: 'maria@email.com' });
    });

    it('403 para a conta da equipe (entra só com senha)', async () => {
      prisma.usuario.findUnique.mockResolvedValue({ ...doadoraNoBanco, doadora: null, profissionalBlh: { id: 1 } });
      await expect(service.entrarComGoogle('token')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('403 para cadastro arquivado, como no login com senha', async () => {
      prisma.usuario.findUnique.mockResolvedValue({ ...doadoraNoBanco, doadora: { ...doadoraNoBanco.doadora, statusCadastro: 'arquivado' } });
      await expect(service.entrarComGoogle('token')).rejects.toThrow(MENSAGEM_CADASTRO_INATIVO);
    });

    it('token inválido: 401 e nem consulta o banco', async () => {
      google.verificar.mockRejectedValue(new UnauthorizedException(MENSAGEM_GOOGLE_INVALIDO));
      await expect(service.entrarComGoogle('token')).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('entra com e-mail e senha corretos (e-mail em maiúsculas também vale)', async () => {
      prisma.usuario.findUnique.mockResolvedValue({ ...doadoraNoBanco, senhaHash });

      const sessao = await service.login({ emailOuCpf: 'Maria@Email.com', senha: 'senhaSegura123' });

      expect(prisma.usuario.findUnique.mock.calls[0][0].where).toEqual({ email: 'maria@email.com' });
      expect(sessao.token).toEqual(expect.any(String));
      expect(sessao.usuario).not.toHaveProperty('senhaHash');
    });

    it('entra com CPF com pontuação', async () => {
      prisma.doadora.findUnique.mockResolvedValue({ usuario: { ...doadoraNoBanco, senhaHash } });

      const sessao = await service.login({ emailOuCpf: '529.982.247-25', senha: 'senhaSegura123' });

      expect(prisma.doadora.findUnique.mock.calls[0][0].where).toEqual({ cpf: '52998224725' });
      expect(sessao.usuario.perfil).toBe('doadora');
    });

    it('identifica o perfil equipe pela tabela profissional_blh', async () => {
      prisma.usuario.findUnique.mockResolvedValue({
        ...doadoraNoBanco,
        doadora: null,
        profissionalBlh: { id: 1 },
        senhaHash,
      });

      const sessao = await service.login({ emailOuCpf: 'equipe@blh.furg.br', senha: 'senhaSegura123' });

      expect(sessao.usuario.perfil).toBe('equipe');
      expect(sessao.usuario.doadora).toBeNull();
    });

    it.each([
      ['senha errada', { ...doadoraNoBanco, senhaHash }, 'senhaErrada99'],
      ['e-mail não cadastrado', null, 'senhaSegura123'],
      ['conta sem senha (só Google / nunca fez primeiro acesso)', { ...doadoraNoBanco, senhaHash: null }, 'senhaSegura123'],
    ])('401 com a MESMA mensagem genérica: %s', async (_caso, encontrado, senha) => {
      prisma.usuario.findUnique.mockResolvedValue(encontrado);

      await expect(service.login({ emailOuCpf: 'maria@email.com', senha })).rejects.toThrow(
        new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS),
      );
    });

    describe('doadora com cadastro arquivado (RN)', () => {
      const arquivada = {
        ...doadoraNoBanco,
        doadora: { ...doadoraNoBanco.doadora, statusCadastro: 'arquivado' },
      };

      it('403 com a senha correta: não recebe token', async () => {
        prisma.usuario.findUnique.mockResolvedValue({ ...arquivada, senhaHash });

        await expect(service.login({ emailOuCpf: 'maria@email.com', senha: 'senhaSegura123' })).rejects.toThrow(
          new ForbiddenException(MENSAGEM_CADASTRO_INATIVO),
        );
      });

      it('401 genérico com a senha errada: não revela que o cadastro está arquivado', async () => {
        prisma.usuario.findUnique.mockResolvedValue({ ...arquivada, senhaHash });

        await expect(service.login({ emailOuCpf: 'maria@email.com', senha: 'senhaErrada99' })).rejects.toThrow(
          new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS),
        );
      });

      it('doadora "não apta" mas com cadastro ativo continua entrando (status independentes)', async () => {
        prisma.usuario.findUnique.mockResolvedValue({
          ...doadoraNoBanco,
          doadora: { ...doadoraNoBanco.doadora, statusAptidao: 'nao_apta' },
          senhaHash,
        });

        const sessao = await service.login({ emailOuCpf: 'maria@email.com', senha: 'senhaSegura123' });
        expect(sessao.usuario.doadora?.statusAptidao).toBe('nao_apta');
      });
    });

    it('401 genérico para texto que não é e-mail nem CPF, sem consultar o banco', async () => {
      await expect(service.login({ emailOuCpf: 'maria', senha: 'senhaSegura123' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.usuario.findUnique).not.toHaveBeenCalled();
      expect(prisma.doadora.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('primeiroAcesso (RF27)', () => {
    const dados = { cpf: '52998224725', dataNascimento: '1995-04-20', senha: 'minhaSenha123' };
    const cadastradaPelaEquipe = (extra: Record<string, unknown> = {}) => ({
      id: 1,
      dataNascimento: new Date('1995-04-20T00:00:00Z'),
      statusCadastro: 'ativo',
      usuario: { senhaHash: null, googleSub: null },
      ...extra,
    });

    it('cria a senha (só como hash bcrypt) e já abre a sessão', async () => {
      prisma.doadora.findUnique.mockResolvedValue(cadastradaPelaEquipe());
      prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
      prisma.usuario.findUniqueOrThrow.mockResolvedValue(doadoraNoBanco);

      const sessao = await service.primeiroAcesso(dados);

      const { where, data } = prisma.usuario.updateMany.mock.calls[0][0];
      expect(where).toEqual({ id: 1, senhaHash: null }); // só grava se continuar sem senha
      await expect(bcrypt.compare('minhaSenha123', data.senhaHash)).resolves.toBe(true);
      expect(sessao.token).toEqual(expect.any(String));
    });

    it.each([
      ['CPF não cadastrado', null],
      ['data de nascimento que não confere', cadastradaPelaEquipe({ dataNascimento: new Date('1990-01-01T00:00:00Z') })],
    ])('401 com a MESMA mensagem: %s (não revela quais CPFs existem)', async (_caso, encontrada) => {
      prisma.doadora.findUnique.mockResolvedValue(encontrada);

      await expect(service.primeiroAcesso(dados)).rejects.toThrow(new UnauthorizedException(MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE));
      expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
    });

    it('409 quando o cadastro já tem senha (não sobrescreve)', async () => {
      prisma.doadora.findUnique.mockResolvedValue(cadastradaPelaEquipe({ usuario: { senhaHash: 'hash-existente' } }));

      await expect(service.primeiroAcesso(dados)).rejects.toThrow(ConflictException);
      expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
    });

    it('409 para conta criada pelo Google: CPF e nascimento não bastam para criar senha nela', async () => {
      prisma.doadora.findUnique.mockResolvedValue(cadastradaPelaEquipe({ usuario: { senhaHash: null, googleSub: 'google-123' } }));

      await expect(service.primeiroAcesso(dados)).rejects.toThrow(new ConflictException(MENSAGEM_CONTA_DO_GOOGLE));
      expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
    });

    it('409 se outro pedido criou a senha no mesmo instante (gravação condicional não altera nada)', async () => {
      prisma.doadora.findUnique.mockResolvedValue(cadastradaPelaEquipe());
      prisma.usuario.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.primeiroAcesso(dados)).rejects.toThrow(ConflictException);
      expect(prisma.usuario.findUniqueOrThrow).not.toHaveBeenCalled();
    });

    it('403 para cadastro inativo (arquivada não acessa o app)', async () => {
      prisma.doadora.findUnique.mockResolvedValue(cadastradaPelaEquipe({ statusCadastro: 'arquivado' }));

      await expect(service.primeiroAcesso(dados)).rejects.toThrow(new ForbiddenException(MENSAGEM_CADASTRO_INATIVO));
      expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('buscarUsuarioAtual', () => {
    it('devolve dados e perfil, sem senha_hash', async () => {
      prisma.usuario.findUnique.mockResolvedValue(doadoraNoBanco);

      const usuario = await service.buscarUsuarioAtual(1);

      expect(usuario).toEqual({
        id: 1,
        nome: 'Maria da Silva',
        email: 'maria@email.com',
        telefone: null,
        perfil: 'doadora',
        doadora: { cpf: '52998224725', matricula: null, statusCadastro: 'ativo', statusAptidao: 'pendente' },
      });
      // A consulta nem pede a coluna senha_hash ao banco.
      expect(prisma.usuario.findUnique.mock.calls[0][0].select).not.toHaveProperty('senhaHash');
    });

    it('401 se o dono do token não existe mais', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      await expect(service.buscarUsuarioAtual(123)).rejects.toThrow(UnauthorizedException);
    });
  });
});
