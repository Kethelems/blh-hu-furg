import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Perfil } from '../common/decorators/roles.decorator';
import { MENSAGEM_CADASTRO_INATIVO } from '../common/guards/jwt-auth.guard';
import { PayloadJwt } from '../common/guards/usuario-autenticado';
import { somenteDigitos } from '../common/validators/cpf.validator';
import { PrismaService } from '../prisma/prisma.service';
import { CadastroDto } from './dto/cadastro.dto';
import { LoginDto } from './dto/login.dto';
import { SessaoDto, UsuarioAutenticadoDto } from './dto/sessao.dto';

/**
 * Custo do bcrypt: o hash é recalculado 2^10 vezes. Deixa cada tentativa de senha lenta
 * (~70 ms) para quem tentar adivinhar em massa, sem pesar para quem faz um login normal.
 */
export const CUSTO_BCRYPT = 10;

/** Mesma mensagem para qualquer falha de login: não revela se o erro foi no e-mail/CPF ou na senha. */
export const MENSAGEM_CREDENCIAIS_INVALIDAS = 'E-mail/CPF ou senha incorretos.';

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
  ) {}

  /**
   * Autocadastro da doadora. Cria usuario + doadora numa única gravação: o Prisma executa
   * os dois INSERTs numa transação, então nunca sobra um "usuario" sem "doadora".
   *
   * Não se preenchem matricula nem os status. matricula fica null até a equipe aprovar (RN).
   * statusAptidao = pendente e statusCadastro = ativo vêm do @default do schema.
   */
  async cadastrar(dto: CadastroDto): Promise<SessaoDto> {
    await this.garantirEmailECpfLivres(dto.email, dto.cpf);

    const senhaHash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);

    const usuario = await this.prisma.usuario.create({
      data: {
        nome: dto.nome,
        email: dto.email,
        senhaHash,
        telefone: dto.telefone ?? null,
        tipo: 'doadora',
        doadora: {
          create: {
            cpf: dto.cpf,
            dataNascimento: new Date(`${dto.dataNascimento}T00:00:00Z`),
            aguaEncanada: dto.aguaEncanada,
            redeEsgoto: dto.redeEsgoto,
            possuiFreezer: dto.possuiFreezer,
            energiaEletrica: dto.energiaEletrica,
          },
        },
      },
      select: selecaoUsuario,
    });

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

  private async garantirEmailECpfLivres(email: string, cpf: string): Promise<void> {
    const [emailEmUso, cpfEmUso] = await Promise.all([
      this.prisma.usuario.findUnique({ where: { email }, select: { id: true } }),
      this.prisma.doadora.findUnique({ where: { cpf }, select: { id: true } }),
    ]);

    if (emailEmUso) throw new ConflictException('Este e-mail já está cadastrado.');
    if (cpfEmUso) throw new ConflictException('Este CPF já está cadastrado.');
    // Se dois cadastros iguais chegarem ao mesmo tempo, os dois passam por aqui, e o segundo
    // INSERT falha no índice único do banco (P2002). O HttpExceptionFilter transforma isso em 409.
  }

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
