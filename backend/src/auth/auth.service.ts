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

// No primeiro acesso, a mesma mensagem para CPF inexistente, código errado e código vencido.
export const MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE =
  'CPF ou código de acesso não conferem, ou o código já venceu. Confira os dados ou peça um novo código à equipe do BLH.';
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
   * Criar ou redefinir a senha (RF27): a doadora informa o CPF e o código de acesso de uso único que
   * a equipe gerou para ela (decisão da autora em 2026-11-24). Serve ao primeiro acesso de quem foi
   * cadastrada pela equipe e a quem esqueceu a senha. CPF inexistente, código errado e código
   * vencido têm a mesma mensagem (não revela quais CPFs existem); cadastro inativo é 403.
   */
  async primeiroAcesso(dto: PrimeiroAcessoDto): Promise<SessaoDto> {
    const doadora = await this.prisma.doadora.findUnique({
      where: { cpf: dto.cpf },
      select: { id: true, statusCadastro: true, codigoAcessoHash: true, codigoAcessoExpiraEm: true, usuario: { select: { googleSub: true } } },
    });

    // Compara sempre com algum hash, mesmo sem doadora ou sem código, para o tempo de resposta não
    // indicar se o CPF existe.
    const codigoConfere = await bcrypt.compare(dto.codigo, doadora?.codigoAcessoHash ?? HASH_FALSO);
    const noPrazo = !!doadora?.codigoAcessoExpiraEm && doadora.codigoAcessoExpiraEm > new Date();
    if (!doadora || !doadora.codigoAcessoHash || !codigoConfere || !noPrazo) {
      throw new UnauthorizedException(MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE);
    }
    // Conta criada pelo Google entra pelo Google (a equipe nem consegue gerar código para ela).
    if (doadora.usuario.googleSub) {
      throw new ConflictException(MENSAGEM_CONTA_DO_GOOGLE);
    }
    if (doadora.statusCadastro === 'arquivado') {
      throw new CadastroInativoException();
    }

    const senhaHash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);
    const codigoUsado = doadora.codigoAcessoHash;

    // Uso único: apaga o código e grava a senha na mesma transação, só se o código ainda for o mesmo.
    // Em dois pedidos simultâneos com o mesmo código, o segundo não acha mais o código (count = 0).
    const gravou = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.doadora.updateMany({
        where: { id: doadora.id, codigoAcessoHash: codigoUsado },
        data: { codigoAcessoHash: null, codigoAcessoExpiraEm: null },
      });
      if (count === 0) return false;
      await tx.usuario.update({ where: { id: doadora.id }, data: { senhaHash } });
      return true;
    });
    if (!gravou) {
      throw new UnauthorizedException(MENSAGEM_PRIMEIRO_ACESSO_NAO_CONFERE);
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
