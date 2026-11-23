import { BadRequestException, ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Perfil } from '../common/decorators/roles.decorator';
import { CadastroInativoException } from '../common/guards/jwt-auth.guard';
import { PayloadJwt } from '../common/guards/usuario-autenticado';
import { somenteDigitos } from '../common/validators/cpf.validator';
import { DoadorasService } from '../doadoras/doadoras.service';
import { PrismaService } from '../prisma/prisma.service';
import { CadastroDto } from './dto/cadastro.dto';
import { GoogleService } from './google.service';
import { LoginDto } from './dto/login.dto';
import { PrimeiroAcessoDto } from './dto/primeiro-acesso.dto';
import { RespostaGoogleDto, SessaoDto, UsuarioAutenticadoDto } from './dto/sessao.dto';

// Custo do bcrypt (2^10 rodadas): cada tentativa leva ~70 ms, o que dificulta ataques de força bruta.
export const CUSTO_BCRYPT = 10;

// Mesma mensagem para qualquer falha de login, para não revelar se o erro foi no usuário ou na senha.
export const MENSAGEM_CREDENCIAIS_INVALIDAS = 'E-mail/CPF ou senha incorretos.';

// No primeiro acesso, a mesma mensagem para CPF inexistente e para nascimento errado.
export const MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE =
  'CPF ou data de nascimento não conferem com um cadastro do BLH. Confira os dados ou fale com a equipe.';
export const MENSAGEM_CONTA_DO_GOOGLE = 'Este cadastro foi criado com a conta Google. Entre tocando em "Entrar com Google".';

// Cadastro existe com o e-mail do Google, mas não foi criado pelo Google (ex.: feito pela equipe).
export const MENSAGEM_CONTA_SEM_GOOGLE =
  'Este e-mail já tem cadastro no BLH, mas a conta não foi criada com o Google. Entre com seu e-mail ou CPF e senha. Se ainda não criou senha, use "Primeiro acesso".';

// Hash de uma senha que ninguém usa. A comparação roda mesmo quando o usuário não existe, para
// a resposta levar o mesmo tempo nos dois casos e o tempo não revelar quais e-mails têm conta.
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente', CUSTO_BCRYPT);

// Só as colunas que o app pode ver; senha_hash é lida apenas no login.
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
    private readonly google: GoogleService,
  ) {}

  /**
   * Autocadastro (UC01). A criação da ficha fica no DoadorasService, o mesmo do cadastro pela
   * equipe; aqui só se gera o hash da senha e se abre a sessão. Com conta Google (RF27), o e-mail
   * precisa ser o confirmado pelo Google e a conta pode ficar sem senha (senha_hash nula).
   */
  async cadastrar(dto: CadastroDto): Promise<SessaoDto> {
    const { senha, googleIdToken, ...ficha } = dto;

    let googleSub: string | null = null;
    if (googleIdToken) {
      const conta = await this.google.verificar(googleIdToken);
      // Senão daria para criar conta com o e-mail de outra pessoa usando o próprio Google.
      if (conta.email !== ficha.email) {
        throw new BadRequestException(`O e-mail do cadastro precisa ser o da sua conta Google (${conta.email}).`);
      }
      googleSub = conta.sub;
    }
    const senhaHash = senha ? await bcrypt.hash(senha, CUSTO_BCRYPT) : null;

    const id = await this.doadoras.criar(ficha, senhaHash, googleSub);

    const usuario = await this.prisma.usuario.findUniqueOrThrow({ where: { id }, select: selecaoUsuario });
    return this.abrirSessao(usuario);
  }

  /**
   * Login por e-mail ou CPF. Usuário inexistente, conta ainda sem senha (RF27) e senha errada
   * devolvem o mesmo 401.
   */
  async login(dto: LoginDto): Promise<SessaoDto> {
    const encontrado = await this.buscarParaLogin(dto.emailOuCpf);

    // Compara sempre, mesmo sem usuário (contra o HASH_FALSO).
    const senhaConfere = await bcrypt.compare(dto.senha, encontrado?.senhaHash ?? HASH_FALSO);

    if (!encontrado || !encontrado.senhaHash || !senhaConfere) {
      throw new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS);
    }

    // Regra: doadora arquivada não acessa o app até ser reativada (UC15). A verificação vem depois
    // da senha para que só quem acertou a senha saiba que o cadastro está inativo.
    // Só o statusCadastro bloqueia; não apta continua entrando para ver a mensagem da equipe.
    if (encontrado.doadora?.statusCadastro === 'arquivado') {
      throw new CadastroInativoException();
    }

    const { senhaHash: _descartado, ...usuario } = encontrado;
    return this.abrirSessao(usuario);
  }

  /**
   * Primeiro acesso (RF27): doadora cadastrada pela equipe confirma CPF e data de nascimento e
   * cria a senha. Erros de CPF ou nascimento têm a mesma mensagem; conta que já tem senha é 409
   * e cadastro inativo é 403, como no login.
   */
  async primeiroAcesso(dto: PrimeiroAcessoDto): Promise<SessaoDto> {
    const doadora = await this.prisma.doadora.findUnique({
      where: { cpf: dto.cpf },
      select: { id: true, dataNascimento: true, statusCadastro: true, usuario: { select: { senhaHash: true, googleSub: true } } },
    });

    const nascimentoConfere = doadora?.dataNascimento.toISOString().slice(0, 10) === dto.dataNascimento;
    if (!doadora || !nascimentoConfere) {
      throw new UnauthorizedException(MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE);
    }
    if (doadora.usuario.senhaHash) {
      throw new ConflictException('Este cadastro já tem senha. Entre com seu e-mail ou CPF e sua senha.');
    }
    // Conta criada pelo Google também não tem senha, mas não é "primeiro acesso": senão, quem
    // soubesse o CPF e a data de nascimento criaria uma senha e entraria na conta dela.
    if (doadora.usuario.googleSub) {
      throw new ConflictException(MENSAGEM_CONTA_DO_GOOGLE);
    }
    if (doadora.statusCadastro === 'arquivado') {
      throw new CadastroInativoException();
    }

    const senhaHash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);

    // Só grava se a conta ainda estiver sem senha. Em dois pedidos simultâneos, o segundo não
    // altera nada (count = 0) e recebe 409.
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
   * Entrar com Google (RF27). Entra só na conta que foi criada pelo Google (procurada pelo id fixo
   * da conta, o "sub"). Não liga pelo e-mail: o e-mail do cadastro nunca foi confirmado, e um
   * e-mail digitado errado no cadastro presencial daria a conta a quem for dono dele no Google.
   * Sem cadastro, devolve nome e e-mail para o app abrir o cadastro já preenchido.
   */
  async entrarComGoogle(idToken: string): Promise<RespostaGoogleDto> {
    const conta = await this.google.verificar(idToken);
    const usuario = await this.prisma.usuario.findUnique({ where: { googleSub: conta.sub }, select: selecaoUsuario });

    if (!usuario) {
      const comMesmoEmail = await this.prisma.usuario.findUnique({ where: { email: conta.email }, select: { id: true } });
      if (comMesmoEmail) throw new ForbiddenException(MENSAGEM_CONTA_SEM_GOOGLE);
      return { novoCadastro: true, nome: conta.nome, email: conta.email };
    }

    // Regra: a conta da equipe é única e compartilhada, entra só com e-mail e senha.
    if (usuario.profissionalBlh) {
      throw new ForbiddenException('A conta da equipe entra com e-mail e senha, não com Google.');
    }
    // Mesma regra do login com senha: cadastro arquivado não acessa o app.
    if (usuario.doadora?.statusCadastro === 'arquivado') {
      throw new CadastroInativoException();
    }
    return { novoCadastro: false, ...(await this.abrirSessao(usuario)) };
  }

  /** Dados do usuário do token, lidos do banco para virem atualizados (matrícula, status). */
  async buscarUsuarioAtual(id: number): Promise<UsuarioAutenticadoDto> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id }, select: selecaoUsuario });

    // Token de um usuário que não existe mais: sessão inválida.
    if (!usuario) {
      throw new UnauthorizedException('Sua sessão não é mais válida. Entre novamente.');
    }
    return this.montarUsuario(usuario);
  }

  // ---------------------------------------------------------------------------

  /** Com "@" é e-mail; sem "@", 11 dígitos é CPF. */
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
    // O token leva só o id e o perfil. O conteúdo de um JWT pode ser lido por quem tiver o token,
    // então nenhum dado pessoal vai nele.
    const payload: PayloadJwt = { sub: dados.id, perfil: dados.perfil };
    const token = await this.jwt.signAsync(payload);
    return { token, usuario: dados };
  }

  /** O perfil vem da tabela especializada que tem o registro (doadora ou profissional_blh). */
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
    // Usuário sem especialização é inconsistente e não recebe acesso.
    throw new UnauthorizedException(MENSAGEM_CREDENCIAIS_INVALIDAS);
  }
}
