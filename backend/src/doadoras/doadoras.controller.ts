import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { IdPipe } from '../common/pipes/id.pipe';
import { DoadorasService } from './doadoras.service';
import { AtualizarDoadoraDto } from './dto/atualizar-doadora.dto';
import { FichaDoadoraDto } from './dto/ficha.dto';
import { InicioFrascoDto, LiberarColetaDto } from './dto/frasco-e-liberacao.dto';
import { HistoricoSaudeDto } from './dto/historico-saude.dto';
import { LactenteDto } from './dto/lactente.dto';
import { ListarDoadorasDto } from './dto/listar-doadoras.dto';

/**
 * Cadastro e gestão de doadoras. Rotas sem @Roles servem aos dois perfis; a regra "doadora só
 * vê o próprio cadastro" fica no Service, porque depende do id da URL. Nenhuma rota exclui registro.
 */
@ApiTags('Doadoras')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Sem permissão (ex.: doadora acessando outro cadastro).' })
@Controller('doadoras')
export class DoadorasController {
  constructor(private readonly doadorasService: DoadorasService) {}

  @Post()
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Cadastrar doadora presencialmente, sem senha (UC08)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'E-mail ou CPF já cadastrado.' })
  async criar(@Body() ficha: FichaDoadoraDto, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const id = await this.doadorasService.criar(ficha, null); // sem senha: ela cria no primeiro acesso
    const doadora = await this.doadorasService.buscar(id, usuario);
    return Resposta.comMensagem(doadora, 'Doadora cadastrada. O cadastro segue para a validação de aptidão.');
  }

  @Get()
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Listar doadoras com busca e filtros de status' })
  async listar(@Query() filtros: ListarDoadorasDto) {
    const { itens, total } = await this.doadorasService.listar(filtros);
    return Resposta.paginada(itens, { total, page: filtros.page, pageSize: filtros.pageSize });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar cadastro (sem dados de saúde)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  buscar(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.doadorasService.buscar(id, usuario);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar cadastro (doadora: o próprio; equipe: qualquer um)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'E-mail ou CPF já cadastrado.' })
  async atualizar(
    @Param('id', IdPipe) id: number,
    @Body() dto: AtualizarDoadoraDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    const doadora = await this.doadorasService.atualizar(id, dto, usuario);
    return Resposta.comMensagem(doadora, 'Cadastro atualizado.');
  }

  @Patch(':id/arquivar')
  @ApiOperation({ summary: 'Inativar cadastro sem excluir (doadora: o próprio, RF28; equipe: qualquer um)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Cadastro já está inativo.' })
  async arquivar(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const doadora = await this.doadorasService.arquivar(id, usuario);
    return Resposta.comMensagem(doadora, 'Cadastro inativado. A matrícula e o histórico foram preservados.');
  }

  @Patch(':id/reativar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Reativar cadastro inativo (UC15)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  @ApiConflictResponse({ type: RespostaErro, description: 'Cadastro já está ativo.' })
  async reativar(@Param('id', IdPipe) id: number) {
    const doadora = await this.doadorasService.reativar(id);
    return Resposta.comMensagem(
      doadora,
      'Cadastro reativado com a mesma matrícula. A doadora precisa reenviar exames atualizados para nova validação de aptidão.',
    );
  }

  @Patch(':id/inicio-frasco')
  @ApiOperation({ summary: 'Informar o dia em que começou a encher o frasco (doadora: o próprio; equipe: qualquer um)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  async informarInicioFrasco(@Param('id', IdPipe) id: number, @Body() dto: InicioFrascoDto, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const doadora = await this.doadorasService.informarInicioFrasco(id, dto, usuario);
    return Resposta.comMensagem(doadora, 'Data salva. O leite pode ficar guardado até 15 dias a partir desse dia.');
  }

  @Post(':id/codigo-acesso')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Gerar código de acesso de uso único (24 h) para a doadora criar ou redefinir a senha' })
  @ApiNotFoundResponse({ type: RespostaErro })
  async gerarCodigoAcesso(@Param('id', IdPipe) id: number) {
    const resultado = await this.doadorasService.gerarCodigoAcesso(id);
    return Resposta.comMensagem(resultado, 'Código gerado. Passe o código à doadora: ela usa em "Criar senha", com o CPF, em até 24 horas.');
  }

  @Patch(':id/liberar-coleta')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Liberar kit e coleta com exames a atualizar (doadora pendente)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  async liberarColeta(@Param('id', IdPipe) id: number, @Body() dto: LiberarColetaDto) {
    const doadora = await this.doadorasService.liberarColeta(id, dto);
    return Resposta.comMensagem(
      doadora,
      dto.liberada
        ? 'Coleta liberada com exames a atualizar. O leite só poderá ser aproveitado depois que a doadora for considerada apta.'
        : 'Liberação retirada. Kit e coleta voltam a depender da aptidão.',
    );
  }

  // --- Histórico de saúde (dado sensível, RNF08) ---

  @Get(':id/historico-saude')
  @ApiOperation({ summary: 'Consultar histórico de saúde (a própria doadora ou a equipe)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  buscarHistorico(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.doadorasService.buscarHistorico(id, usuario);
  }

  @Put(':id/historico-saude')
  @ApiOperation({ summary: 'Preencher ou substituir o histórico de saúde' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  async salvarHistorico(
    @Param('id', IdPipe) id: number,
    @Body() dto: HistoricoSaudeDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    const historico = await this.doadorasService.salvarHistorico(id, dto, usuario);
    return Resposta.comMensagem(historico, 'Dados de saúde salvos.');
  }

  // --- Lactentes ---

  @Get(':id/lactentes')
  @ApiOperation({ summary: 'Listar bebês da doadora' })
  @ApiNotFoundResponse({ type: RespostaErro })
  listarLactentes(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.doadorasService.listarLactentes(id, usuario);
  }

  @Post(':id/lactentes')
  @ApiOperation({ summary: 'Adicionar bebê (ex.: gemelar ou nova gestação)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  async adicionarLactente(
    @Param('id', IdPipe) id: number,
    @Body() dto: LactenteDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    const lactente = await this.doadorasService.adicionarLactente(id, dto, usuario);
    return Resposta.comMensagem(lactente, 'Bebê adicionado.');
  }

  @Patch(':id/lactentes/:lactenteId')
  @ApiOperation({ summary: 'Editar dados de um bebê' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  async atualizarLactente(
    @Param('id', IdPipe) id: number,
    @Param('lactenteId', IdPipe) lactenteId: number,
    @Body() dto: LactenteDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    const lactente = await this.doadorasService.atualizarLactente(id, lactenteId, dto, usuario);
    return Resposta.comMensagem(lactente, 'Dados do bebê atualizados.');
  }
}
