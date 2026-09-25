import { Body, Controller, Get, HttpCode, HttpStatus, NotImplementedException, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import { LoginDto } from './dto/login.dto';
import { SessaoDto, UsuarioAutenticadoDto } from './dto/sessao.dto';

const emData = (modelo: new () => unknown) => ({
  schema: { properties: { data: { $ref: getSchemaPath(modelo) }, message: { type: 'string' } } },
});

/**
 * Rotas de autenticação. Só recebe, valida (via DTO) e repassa ao AuthService.
 * Regra de negócio e decisão de perfil ficam no Service e nos guards.
 */
@ApiTags('Autenticação')
@ApiExtraModels(SessaoDto, UsuarioAutenticadoDto)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('cadastro')
  @ApiOperation({ summary: 'Autocadastro de doadora (cria a conta e já devolve o token)' })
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
  @HttpCode(HttpStatus.OK) // login não cria recurso, então 200 e não o 201 padrão do POST
  @ApiOperation({ summary: 'Entrar com e-mail ou CPF e senha' })
  @ApiOkResponse({ ...emData(SessaoDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'E-mail/CPF ou senha incorretos.' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Dados e perfil do usuário logado' })
  @ApiOkResponse({ ...emData(UsuarioAutenticadoDto) })
  @ApiUnauthorizedResponse({ type: RespostaErro, description: 'Token ausente, inválido ou expirado.' })
  me(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.authService.buscarUsuarioAtual(usuario.id);
  }

  /**
   * TODO (RF27): login com Google. Stub explícito. Responde 501 em vez de simular um login,
   * para nenhuma tela depender de um fluxo que ainda não existe de verdade.
   */
  @Public()
  @Post('google')
  @ApiOperation({ summary: '(Ainda não disponível) Entrar com Google' })
  @ApiResponse({ status: 501, type: RespostaErro, description: 'Funcionalidade ainda não implementada.' })
  google(): never {
    throw new NotImplementedException('O login com Google ainda não está disponível. Entre com e-mail ou CPF e senha.');
  }
}
