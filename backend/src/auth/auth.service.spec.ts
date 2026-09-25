import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { MENSAGEM_CADASTRO_INATIVO } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, MENSAGEM_CREDENCIAIS_INVALIDAS } from './auth.service';
import { CadastroDto } from './dto/cadastro.dto';

const jwt = new JwtService({ secret: 'segredo-de-teste-com-mais-de-32-caracteres', signOptions: { expiresIn: '1h' } });

function criarPrismaFalso() {
  return {
    usuario: { findUnique: jest.fn(), create: jest.fn() },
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
  let service: AuthService;
  let senhaHash: string;

  beforeAll(async () => {
    senhaHash = await bcrypt.hash('senhaSegura123', 4); // custo baixo só para o teste ser rápido
  });

  beforeEach(() => {
    prisma = criarPrismaFalso();
    service = new AuthService(prisma as unknown as PrismaService, jwt);
  });

  describe('cadastrar', () => {
    it('cria usuario + doadora, guarda a senha só como hash bcrypt e devolve token', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      prisma.doadora.findUnique.mockResolvedValue(null);
      prisma.usuario.create.mockResolvedValue(doadoraNoBanco);

      const sessao = await service.cadastrar(dadosCadastro);

      const gravado = prisma.usuario.create.mock.calls[0][0].data;
      expect(gravado.senhaHash).not.toBe('senhaSegura123');
      await expect(bcrypt.compare('senhaSegura123', gravado.senhaHash)).resolves.toBe(true);
      expect(gravado.tipo).toBe('doadora');
      expect(gravado).not.toHaveProperty('senha');

      expect(sessao.usuario.perfil).toBe('doadora');
      expect(await jwt.verifyAsync(sessao.token)).toMatchObject({ sub: 1, perfil: 'doadora' });
    });

    it('não preenche matrícula nem status: ficam para a aprovação da equipe e os defaults do banco', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      prisma.doadora.findUnique.mockResolvedValue(null);
      prisma.usuario.create.mockResolvedValue(doadoraNoBanco);

      await service.cadastrar(dadosCadastro);

      const doadora = prisma.usuario.create.mock.calls[0][0].data.doadora.create;
      expect(doadora).not.toHaveProperty('matricula');
      expect(doadora).not.toHaveProperty('statusAptidao');
      expect(doadora).not.toHaveProperty('statusCadastro');
    });

    it('409 com mensagem específica quando o e-mail já está cadastrado, sem gravar nada', async () => {
      prisma.usuario.findUnique.mockResolvedValue({ id: 99 });
      prisma.doadora.findUnique.mockResolvedValue(null);

      await expect(service.cadastrar(dadosCadastro)).rejects.toThrow(new ConflictException('Este e-mail já está cadastrado.'));
      expect(prisma.usuario.create).not.toHaveBeenCalled();
    });

    it('409 com mensagem específica quando o CPF já está cadastrado, sem gravar nada', async () => {
      prisma.usuario.findUnique.mockResolvedValue(null);
      prisma.doadora.findUnique.mockResolvedValue({ id: 99 });

      await expect(service.cadastrar(dadosCadastro)).rejects.toThrow(new ConflictException('Este CPF já está cadastrado.'));
      expect(prisma.usuario.create).not.toHaveBeenCalled();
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
