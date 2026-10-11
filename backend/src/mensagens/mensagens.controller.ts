import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { PaginacaoDto } from '../common/dto/paginacao.dto';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { IdPipe } from '../common/pipes/id.pipe';
import { EnviarMensagemDto } from './dto/mensagens.dto';
import { MensagensService } from './mensagens.service';
import { MODELOS_MENSAGEM } from './modelos';

/** Mensagens entre doadora e equipe (UC16, RF17, RF18). */
@ApiTags('Mensagens')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Doadora acessando conversa de outra, ou rota só da equipe.' })
@Controller()
export class MensagensController {
  constructor(private readonly mensagensService: MensagensService) {}

  @Get('doadoras/:id/mensagens')
  @ApiOperation({ summary: 'Conversa da doadora com a equipe (as 100 mais recentes, da mais antiga para a mais nova)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  listar(@Param('id', IdPipe) doadoraId: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.mensagensService.listar(doadoraId, usuario);
  }

  @Post('doadoras/:id/mensagens')
  @ApiOperation({ summary: 'Enviar mensagem na conversa (doadora: na dela; equipe: em qualquer uma)' })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Mensagem vazia ou longa demais.' })
  @ApiNotFoundResponse({ type: RespostaErro })
  enviar(@Param('id', IdPipe) doadoraId: number, @Body() dto: EnviarMensagemDto, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.mensagensService.enviar(doadoraId, dto, usuario);
  }

  @Patch('doadoras/:id/mensagens/marcar-lidas')
  @ApiOperation({ summary: 'Marcar como lidas as mensagens recebidas nesta conversa' })
  @ApiNotFoundResponse({ type: RespostaErro })
  marcarLidas(@Param('id', IdPipe) doadoraId: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.mensagensService.marcarLidas(doadoraId, usuario);
  }

  @Get('mensagens/conversas')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Caixa de entrada: conversas pela mais recente, com as não lidas de cada uma' })
  async conversas(@Query() filtros: PaginacaoDto) {
    const { itens, total } = await this.mensagensService.conversas(filtros);
    return Resposta.paginada(itens, { total, page: filtros.page, pageSize: filtros.pageSize });
  }

  @Get('mensagens/nao-lidas')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Contador de mensagens de doadoras ainda não lidas' })
  naoLidas() {
    return this.mensagensService.naoLidas();
  }

  @Get('mensagens/modelos')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Modelos de mensagem para editar e enviar' })
  modelos() {
    return MODELOS_MENSAGEM;
  }
}
