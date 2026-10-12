import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { IdPipe } from '../common/pipes/id.pipe';
import { CriarRelatorioRotaDto, ListarRelatoriosRotaDto, SugestaoRotaDto } from './relatorios-rota.dto';
import { RelatoriosRotaService } from './relatorios-rota.service';

/** Relatório da rota (UC18), só da equipe. */
@ApiTags('Relatório da rota')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Rota só da equipe.' })
@Roles('equipe')
@Controller('relatorios-rota')
export class RelatoriosRotaController {
  constructor(private readonly service: RelatoriosRotaService) {}

  // Antes de ":id", senão "sugestao" seria lido como id.
  @Get('sugestao')
  @ApiOperation({ summary: 'Visitas em casa realizadas no dia e o volume, para preencher o relatório' })
  @ApiBadRequestResponse({ type: RespostaErro })
  sugestao(@Query() filtro: SugestaoRotaDto) {
    return this.service.sugestao(filtro.data);
  }

  @Post()
  @ApiOperation({ summary: 'Registrar o relatório da rota do dia, com as caixas térmicas' })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Dado inválido (km final menor, retorno antes da saída, placa...).' })
  async criar(@Body() dto: CriarRelatorioRotaDto) {
    return Resposta.comMensagem(await this.service.criar(dto), 'Relatório da rota registrado.');
  }

  @Get()
  @ApiOperation({ summary: 'Relatórios de rota, do mais recente para o mais antigo' })
  async listar(@Query() filtros: ListarRelatoriosRotaDto) {
    const { itens, total } = await this.service.listar(filtros);
    return Resposta.paginada(itens, { total, page: filtros.page, pageSize: filtros.pageSize });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Um relatório da rota' })
  @ApiNotFoundResponse({ type: RespostaErro })
  buscar(@Param('id', IdPipe) id: number) {
    return this.service.buscar(id);
  }
}
