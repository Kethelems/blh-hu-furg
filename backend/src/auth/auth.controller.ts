import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
  ApiExtraModels,
  ApiResponse,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { AuthService } from './auth.service';
import { CadastroDto } from './dto/cadastro.dto';
import { GoogleDto } from './dto/google.dto';
import { LoginDto } from './dto/login.dto';
import { PrimeiroAcessoDto } from './dto/primeiro-acesso.dto';
import { RespostaGoogleDto, SessaoDto, UsuarioAutenticadoDto } from './dto/sessao.dto';
import { LIMITE_POR_CONTA, LimiteTentativasGuard } from './limite-tentativas.guard';

export const UM_MINUTO = 60_000;

const emData = (modelo: new () => unknown) => ({
  schema: { properties: { data: { $ref: getSchemaPath(modelo) }, message: { type: 'string' } } },
});

/** Rotas de autenticação. As regras ficam no AuthService e nos guards. */
@ApiTags('Autenticação')
@ApiExtraModels(SessaoDto, UsuarioAutenticadoDto, RespostaGoogleDto)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('cadastro')
  @UseGuards(LimiteTentativasGuard) // 10 por minuto por IP
  @ApiOperation({ summary: 'Autocadastro de doadora (cria a conta e já devolve o token)' })
  @ApiResponse({ status: 429, type: RespostaErro, description: 'Muitas tentativas seguidas.' })
  @ApiCreatedResponse({ description: 'Cadastro criado.', ...emData(SessaoDto) })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Dado inválido (CPF, e-mail, senha curta...).' })
  @ApiConflictResponse({ type: RespostaErro, description: 'E-mail ou CPF já cadastrado.' })
  async cadastrar(@Body() dto: CadastroDto) {
    const sessao = await this.authService.cadastrar(dto);
    return Resposta.comMensagem(
      sessao,
      'Cadastro realizado! Sua matrícula será gerada quando a equipe do BLH aprovar seu cadastro.',
    );
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK) // login não cria recurso: 200 em vez de 201
  // 10 tentativas por minuto por IP e conta, com bloqueio de 1 minuto. É mais brando que o do
  // primeiro acesso porque a conta da equipe é compartilhada e os PCs do hospital usam o mesmo IP.
  @UseGuards(LimiteTentativasGuard)
  @Throttle({ default: { limit: 10, ttl: UM_MINUTO, blockDuration: UM_MINUTO } })
  @ApiOperation({ summary: 'Entrar com e-mail ou CPF e senha' })
  @ApiOkResponse({ ...emData(SessaoDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'E-mail/CPF ou senha incorretos.' })
  @ApiForbiddenResponse({ type: RespostaErro, description: 'Cadastro da doadora está inativo (arquivado).' })
  @ApiResponse({ status: 429, type: RespostaErro, description: 'Muitas tentativas. Aguarde um minuto.' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('primeiro-acesso')
  @HttpCode(HttpStatus.OK)
  // 5 tentativas por minuto por IP e CPF, para não dar para testar códigos de acesso em sequência.
  // Por CPF, sem o IP: 5 por hora, com 1 hora de bloqueio (decisão da autora em 2026-11-23). Com o
  // código vencendo em 24 h, dá no máximo ~120 palpites entre 1 milhão de códigos possíveis.
  @UseGuards(LimiteTentativasGuard)
  @Throttle({
    default: { limit: 5, ttl: UM_MINUTO, blockDuration: 5 * UM_MINUTO },
    [LIMITE_POR_CONTA]: { limit: 5, ttl: 60 * UM_MINUTO, blockDuration: 60 * UM_MINUTO },
  })
  @ApiOperation({ summary: 'Criar ou redefinir a senha com CPF e código de acesso gerado pela equipe (RF27)' })
  @ApiOkResponse({ ...emData(SessaoDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'CPF ou código de acesso não conferem, ou o código já venceu.' })
  @ApiConflictResponse({ type: RespostaErro, description: 'O cadastro já tem senha.' })
  @ApiForbiddenResponse({ type: RespostaErro, description: 'Cadastro inativo.' })
  @ApiResponse({ status: 429, type: RespostaErro, description: 'Muitas tentativas. Aguarde alguns minutos.' })
  async primeiroAcesso(@Body() dto: PrimeiroAcessoDto) {
    const sessao = await this.authService.primeiroAcesso(dto);
    return Resposta.comMensagem(sessao, 'Senha criada. Bem-vinda ao app do BLH!');
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Dados e perfil do usuário logado' })
  @ApiOkResponse({ ...emData(UsuarioAutenticadoDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'Token ausente, inválido ou expirado.' })
  @ApiForbiddenResponse({ type: RespostaErro, description: 'Cadastro da doadora está inativo (arquivado).' })
  me(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.authService.buscarUsuarioAtual(usuario.id);
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LimiteTentativasGuard)
  @Throttle({ default: { limit: 10, ttl: UM_MINUTO, blockDuration: UM_MINUTO } })
  @ApiOperation({ summary: 'Entrar com Google (RF27). Sem cadastro, devolve nome e e-mail para o app abrir o cadastro.' })
  @ApiOkResponse({ ...emData(RespostaGoogleDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'Token do Google inválido, vencido ou de outro app.' })
  @ApiForbiddenResponse({ type: RespostaErro, description: 'Conta da equipe, ou cadastro inativo.' })
  @ApiResponse({ status: 503, type: RespostaErro, description: 'Login com Google não configurado no servidor.' })
  google(@Body() dto: GoogleDto) {
    return this.authService.entrarComGoogle(dto.idToken);
  }
}
