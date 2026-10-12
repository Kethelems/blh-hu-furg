import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { CriarAdministradorDto } from './equipe.dto';
import { EquipeService } from './equipe.service';

/** Contas da equipe (UC22), só para quem já é da equipe. */
@ApiTags('Equipe')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Rota só da equipe.' })
@Roles('equipe')
@Controller('equipe/administradores')
export class EquipeController {
  constructor(private readonly equipeService: EquipeService) {}

  @Post()
  @ApiOperation({ summary: 'Cadastrar administrador (nova conta da equipe, com senha inicial)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'E-mail ou matrícula já em uso.' })
  async criar(@Body() dto: CriarAdministradorDto) {
    const conta = await this.equipeService.criar(dto);
    return Resposta.comMensagem(conta, 'Conta criada. Passe o e-mail e a senha inicial pessoalmente para a pessoa.');
  }

  @Get()
  @ApiOperation({ summary: 'Contas da equipe (sem senha)' })
  listar() {
    return this.equipeService.listar();
  }
}
