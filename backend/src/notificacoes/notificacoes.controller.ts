import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { IdPipe } from '../common/pipes/id.pipe';
import { EnviarAvisoDto, ListarNotificacoesDto } from './dto/notificacoes.dto';
import { NotificacoesService } from './notificacoes.service';

/** Notificações (UC06 para a doadora, UC13 para a equipe). O app busca de tempos em tempos (sem tempo real). */
@ApiTags('Notificações')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Sem permissão para esta notificação ou rota.' })
@Controller('notificacoes')
export class NotificacoesController {
  constructor(private readonly notificacoesService: NotificacoesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar notificações (doadora: só as dela; equipe: todas ou de uma doadora). lida=false conta as não lidas.' })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Filtro inválido (ex.: tipo fora do enum).' })
  async listar(@Query() filtros: ListarNotificacoesDto, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const { itens, total } = await this.notificacoesService.listar(filtros, usuario);
    return Resposta.paginada(itens, { total, page: filtros.page, pageSize: filtros.pageSize });
  }

  @Patch('marcar-todas-lidas')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Marcar todas as notificações como lidas' })
  marcarTodasLidas(@UsuarioAtual() doadora: UsuarioAutenticado) {
    return this.notificacoesService.marcarTodasLidas(doadora);
  }

  @Patch(':id/marcar-lida')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Marcar uma notificação como lida' })
  @ApiNotFoundResponse({ type: RespostaErro })
  marcarLida(@Param('id', IdPipe) id: number, @UsuarioAtual() doadora: UsuarioAutenticado) {
    return this.notificacoesService.marcarLida(id, doadora);
  }

  @Post('grupo')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Aviso para um grupo de doadoras: aptas ou com coleta num dia, com filtro opcional de bairro (RF18/UC13)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Nenhuma doadora no grupo.' })
  async enviarAviso(@Body() dto: EnviarAvisoDto, @UsuarioAtual() equipe: UsuarioAutenticado) {
    const resultado = await this.notificacoesService.enviarAviso(dto, equipe);
    const n = resultado.enviadas;
    return Resposta.comMensagem(resultado, `Aviso enviado para ${n} ${n === 1 ? 'doadora' : 'doadoras'}.`);
  }
}
