import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Perfil } from '../common/decorators/roles.decorator';
import { MENSAGEM_CADASTRO_INATIVO } from '../common/guards/jwt-auth.guard';
import { PayloadJwt } from '../common/guards/usuario-autenticado';
import { somenteDigitos } from '../common/validators/cpf.validator';
import { DoadorasService } from '../doadoras/doadoras.service';
import { PrismaService } from '../prisma/prisma.service';
import { CadastroDto } from './dto/cadastro.dto';
import { LoginDto } from './dto/login.dto';
import { PrimeiroAcessoDto } from './dto/primeiro-acesso.dto';
import { SessaoDto, UsuarioAutenticadoDto } from './dto/sessao.dto';

/**
 * Custo do bcrypt: o hash é recalculado 2^10 vezes. Deixa cada tentativa de senha lenta
 * (~70 ms) para quem tentar adivinhar em massa, sem pesar para quem faz um login normal.
 */
export const CUSTO_BCRYPT = 10;

/** Mesma mensagem para qualquer falha de login: não revela se o erro foi no e-mail/CPF ou na senha. */
export const MENSAGEM_CREDENCIAIS_INVALIDAS = 'E-mail/CPF ou senha incorretos.';

/** Primeiro acesso: mesma mensagem para CPF inexistente e para nascimento que não confere. */
export const MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE =
  'CPF ou data de nascimento não conferem com um cadastro do BLH. Confira os dados ou fale com a equipe.';

/**
 * Hash de uma senha que ninguém usa. Serve para comparar a senha digitada mesmo quando o
 * usuário não existe: assim a resposta demora o mesmo tempo nos dois casos. Sem isso, um login
 * com e-mail inexistente responderia mais rápido, e a demora revelaria quais e-mails têm conta.
 */
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente', CUSTO_BCRYPT);

// Só as colunas que o app pode ver. senha_hash é lida apenas no login (ver buscarParaLogin).
const selecaoUsuario = {
  id: true,
  nome: true,
  email: true,
  telefone: true,
  doadora: { select: { cpf: true, matricula: true, statusCadastro: true, statusAptidao: true } },
  profissionalBlh: { select: { id: true } },
} satisfies Prisma.UsuarioSelect;

type UsuarioSelecionado = Prisma.UsuarioGetPayload<{ select: typeof selecaoUsuario }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly doadoras: DoadorasService,
  ) {}

  /**
   * Autocadastro da doadora (ficha completa + senha). A criação em si (validações de e-mail/CPF,
   * distância, gravação atômica de usuario + doadora + saúde + bebês) é do DoadorasService, o
   * mesmo usado no cadastro presencial pela equipe. Aqui fica só o que é de autenticação:
   * gerar o hash da senha e já abrir a sessão, para ela entrar direto no app.
   */
  async cadastrar(dto: CadastroDto): Promise<SessaoDto> {
    const { senha, ...ficha } = dto;
    const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);

    const id = await this.doadoras.criar(ficha, senhaHash);

    const usuario = await this.prisma.usuario.findUniqueOrThrow({ where: { id }, select: selecaoUsuario });
    return this.abrirSessao(usuario);
  }

  /**
   * Login por e-mail ou CPF. Qualquer falha devolve o mesmo 401:
   * - e-mail/CPF não cadastrado;
   * - conta sem senha (senha_hash nulo: doadora que só entra pelo Google, RF27, ou que ainda
   *   não fez o "primeiro acesso");
   * - senha errada.
   */
  async login(dto: LoginDto): Promise<SessaoDto> {
    const encontrado = await this.buscarParaLogin(dto.emailOuCpf);

    // A comparação roda SEMPRE, inclusive sem usuário (contra o HASH_FALSO), pelo motivo de tempo explicado acima.
    const senhaConfere = await bcrypt.compare(dto.senha, encontrado?.senhaHash ?? HASH_FALSO);

    if (!encontrado || !encontrado.senhaHash || !senhaConfere) {
      throw new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS);
    }

    // RN: doadora arquivada não acessa o app até a equipe reativar (UC15). Esta checagem vem
    // DEPOIS da senha, de propósito: só quem acertou a senha fica sabendo que o cadastro está
    // inativo. Com a senha errada, a resposta continua sendo o 401 genérico.
    // Só statusCadastro bloqueia; statusAptidao (ex.: nao_apta) não impede o acesso.
    if (encontrado.doadora?.statusCadastro === 'arquivado') {
      throw new ForbiddenException(MENSAGEM_CADASTRO_INATIVO);
    }

    const { senhaHash: _descartado, ...usuario } = encontrado;
    return this.abrirSessao(usuario);
  }

  /**
   * Primeiro acesso (RF27): doadora já cadastrada (ex.: pela equipe, UC08) que nunca entrou no
   * app confirma CPF + data de nascimento e cria a própria senha. Depois disso, já entra.
   *
   * - CPF inexistente ou nascimento que não confere: a MESMA mensagem, para não revelar quais
   *   CPFs estão cadastrados (junto com o limite de tentativas da rota).
   * - Conta que já tem senha: 409. Esse aviso só aparece depois de CPF + nascimento conferirem.
   * - Cadastro inativo: 403, a mesma regra do login (arquivada não acessa o app).
   */
  async primeiroAcesso(dto: PrimeiroAcessoDto): Promise<SessaoDto> {
    const doadora = await this.prisma.doadora.findUnique({
      where: { cpf: dto.cpf },
      select: { id: true, dataNascimento: true, statusCadastro: true, usuario: { select: { senhaHash: true } } },
    });

    const nascimentoConfere = doadora?.dataNascimento.toISOString().slice(0, 10) === dto.dataNascimento;
    if (!doadora || !nascimentoConfere) {
      throw new UnauthorizedException(MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE);
    }
    if (doadora.usuario.senhaHash) {
      throw new ConflictException('Este cadastro já tem senha. Entre com seu e-mail ou CPF e sua senha.');
    }
    if (doadora.statusCadastro === 'arquivado') {
      throw new ForbiddenException(MENSAGEM_CADASTRO_INATIVO);
    }

    const senhaHash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);

    // Grava SÓ SE a conta continuar sem senha, numa operação única no banco. Se dois pedidos
    // chegarem ao mesmo tempo, o primeiro grava e o segundo não altera nada (count = 0) → 409.
    // Sem essa condição, o segundo sobrescreveria a senha que o primeiro acabou de criar.
    const { count } = await this.prisma.usuario.updateMany({
      where: { id: doadora.id, senhaHash: null },
      data: { senhaHash },
    });
    if (count === 0) {
      throw new ConflictException('Este cadastro já tem senha. Entre com seu e-mail ou CPF e sua senha.');
    }

    const usuario = await this.prisma.usuario.findUniqueOrThrow({ where: { id: doadora.id }, select: selecaoUsuario });
    return this.abrirSessao(usuario);
  }

  /**
   * Dados do usuário dono do token. Busca no banco (e não só no token) para devolver
   * informação atual, como a matrícula recém-gerada ou uma mudança de status.
   */
  async buscarUsuarioAtual(id: number): Promise<UsuarioAutenticadoDto> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id }, select: selecaoUsuario });

    // Token válido de um usuário que não existe mais: tratado como sessão inválida.
    if (!usuario) {
      throw new UnauthorizedException('Sua sessão não é mais válida. Entre novamente.');
    }
    return this.montarUsuario(usuario);
  }

  // ---------------------------------------------------------------------------

  /** Com "@" é e-mail. Sem "@", 11 dígitos é CPF, com ou sem pontuação. Qualquer outra coisa não encontra ninguém. */
  private async buscarParaLogin(emailOuCpf: string) {
    const selecaoComSenha = { ...selecaoUsuario, senhaHash: true } satisfies Prisma.UsuarioSelect;

    if (emailOuCpf.includes('@')) {
      return this.prisma.usuario.findUnique({
        where: { email: emailOuCpf.toLowerCase() },
        select: selecaoComSenha,
      });
    }

    const cpf = somenteDigitos(emailOuCpf) as string;
    if (cpf.length !== 11) return null;

    const doadora = await this.prisma.doadora.findUnique({
      where: { cpf },
      select: { usuario: { select: selecaoComSenha } },
    });
    return doadora?.usuario ?? null;
  }

  private async abrirSessao(usuario: UsuarioSelecionado): Promise<SessaoDto> {
    const dados = this.montarUsuario(usuario);
    // O token leva só o id (sub) e o perfil: o mínimo para os guards decidirem acesso.
    // Nada de nome, CPF ou status: o conteúdo de um JWT é só codificado, não criptografado,
    // e qualquer pessoa com o token consegue lê-lo.
    const payload: PayloadJwt = { sub: dados.id, perfil: dados.perfil };
    const token = await this.jwt.signAsync(payload);
    return { token, usuario: dados };
  }

  /**
   * O perfil sai de QUAL tabela especializada tem a linha (generalização do diagrama:
   * usuario → doadora | profissional_blh), e não de um campo que o próprio usuário possa enviar.
   */
  private montarUsuario(usuario: UsuarioSelecionado): UsuarioAutenticadoDto {
    const perfil = this.definirPerfil(usuario);
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      telefone: usuario.telefone,
      perfil,
      doadora: perfil === 'doadora' && usuario.doadora ? usuario.doadora : null,
    };
  }

  private definirPerfil(usuario: UsuarioSelecionado): Perfil {
    if (usuario.profissionalBlh) return 'equipe';
    if (usuario.doadora) return 'doadora';
    // Usuário sem nenhuma especialização é dado inconsistente: não recebe acesso.
    throw new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS);
  }
}
