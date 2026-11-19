import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { IdPipe } from '../common/pipes/id.pipe';
import { ColetasService } from './coletas.service';
import { AgendarColetaDto, CriarVisitaDto, ListarColetasDto, RegistrarColetaDto, ResultadoLaboratorioDto, SolicitarColetaDto } from './dto/coletas.dto';

/**
 * Coletas (UC04, UC10, UC11, UC12, UC17). Rotas sem @Roles (listar e detalhe) servem aos dois
 * perfis; o Service garante que a doadora só vê as dela.
 */
@ApiTags('Coletas')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Sem permissão (doadora acessando coleta de outra, ou rota da equipe).' })
@Controller()
export class ColetasController {
  constructor(private readonly coletasService: ColetasService) {}

  @Post('coletas')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Informar que tem leite disponível para coleta (UC04)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Já existe coleta de leite em aberto.' })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Não apta, sem kit, ou coleta em casa fora de Rio Grande.' })
  async solicitar(@Body() dto: SolicitarColetaDto, @UsuarioAtual() doadora: UsuarioAutenticado) {
    const coleta = await this.coletasService.solicitar(dto, doadora);
    return Resposta.comMensagem(coleta, 'Pronto! A equipe do BLH vai agendar a coleta e avisar você.');
  }

  @Post('doadoras/:id/coletas')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Agendar visita direto: entrega de kit ou coleta de leite (UC10)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Fora da rota (RN01), data no passado, doadora não apta ou arquivada.' })
  async criarVisita(@Param('id', IdPipe) doadoraId: number, @Body() dto: CriarVisitaDto) {
    const coleta = await this.coletasService.criarVisita(doadoraId, dto);
    return Resposta.comMensagem(coleta, 'Visita agendada. A doadora foi avisada pelo aplicativo.');
  }

  @Get('coletas')
  @ApiOperation({ summary: 'Listar coletas (equipe: todas, com filtros por bairro e dia; doadora: só as dela)' })
  async listar(@Query() filtros: ListarColetasDto, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const { itens, total } = await this.coletasService.listar(filtros, usuario);
    return Resposta.paginada(itens, { total, page: filtros.page, pageSize: filtros.pageSize });
  }

  // Precisa vir antes de "coletas/:id", senão "rota" seria lido como id.
  @Get('coletas/rota')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Rota de coleta em casa pelo bairro do cadastro (RN01), para mostrar quando a equipe passa' })
  rota(@UsuarioAtual() doadora: UsuarioAutenticado) {
    return this.coletasService.rotaDaDoadora(doadora);
  }

  @Get('coletas/:id')
  @ApiOperation({ summary: 'Detalhe da coleta, com o registro e a regra da rota' })
  @ApiNotFoundResponse({ type: RespostaErro })
  buscar(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.coletasService.buscar(id, usuario);
  }

  @Patch('coletas/:id/agendar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Agendar ou remarcar respeitando a rota do bairro (RN01)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Coleta cancelada ou já realizada.' })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Fora da rota (RN01), data no passado, doadora não apta ou arquivada.' })
  async agendar(@Param('id', IdPipe) id: number, @Body() dto: AgendarColetaDto) {
    const coleta = await this.coletasService.agendar(id, dto);
    return Resposta.comMensagem(coleta, 'Coleta agendada. A doadora foi avisada pelo aplicativo.');
  }

  @Patch('coletas/:id/cancelar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Cancelar coleta (fica no histórico como cancelada)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Já cancelada ou já realizada.' })
  async cancelar(@Param('id', IdPipe) id: number) {
    const coleta = await this.coletasService.cancelar(id);
    return Resposta.comMensagem(coleta, 'Coleta cancelada. A doadora foi avisada pelo aplicativo.');
  }

  @Patch('coletas/:id/pedir-outra-data')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Avisar que não pode na data marcada: a coleta volta para a equipe remarcar' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'A coleta não está agendada.' })
  async pedirOutraData(@Param('id', IdPipe) id: number, @UsuarioAtual() doadora: UsuarioAutenticado) {
    const coleta = await this.coletasService.pedirOutraData(id, doadora);
    return Resposta.comMensagem(coleta, 'Pronto! A equipe do BLH vai escolher outra data e avisar você.');
  }

  @Patch('coletas/:id/confirmar')
  @Roles('doadora')
  @ApiOperation({ summary: '(Doadora) Confirmar que pode receber a equipe na data marcada ("Posso nesse dia")' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'A visita não está agendada.' })
  async confirmar(@Param('id', IdPipe) id: number, @UsuarioAtual() doadora: UsuarioAutenticado) {
    const coleta = await this.coletasService.confirmar(id, doadora);
    return Resposta.comMensagem(coleta, 'Confirmado! A equipe do BLH conta com você nesse dia.');
  }

  @Post('coletas/:id/registrar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Registrar a coleta realizada: volume, frasco, armazenamento, conformidade (UC12)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Coleta não agendada, cancelada ou já registrada.' })
  async registrar(@Param('id', IdPipe) id: number, @Body() dto: RegistrarColetaDto) {
    const coleta = await this.coletasService.registrar(id, dto);
    return Resposta.comMensagem(coleta, coleta.tipo === 'entrega_kit' ? 'Entrega do kit registrada. A doadora já pode informar disponibilidade.' : 'Coleta registrada.');
  }

  @Patch('registros-coleta/:id/resultado')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Resultado do laboratório pós-pasteurização (UC17), separado do registro' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Entrega de kit não tem análise de laboratório.' })
  async registrarResultado(@Param('id', IdPipe) id: number, @Body() dto: ResultadoLaboratorioDto) {
    const coleta = await this.coletasService.registrarResultado(id, dto);
    return Resposta.comMensagem(coleta, 'Resultado do laboratório registrado.');
  }
}
