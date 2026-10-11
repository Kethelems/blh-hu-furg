import { BadRequestException, Body, Controller, Get, Param, PipeTransform, Put, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { DefinirMetaDto, FiltroMesDto, FiltrosIndicadoresDto, FORMATO_MES, MENSAGEM_MES } from './dto/indicadores.dto';
import { IndicadoresService } from './indicadores.service';

/** Valida o ":mes" da URL (AAAA-MM). */
const MesPipe: PipeTransform<string, string> = {
  transform(valor: string) {
    if (!FORMATO_MES.test(valor)) throw new BadRequestException(MENSAGEM_MES);
    return valor;
  },
};

/**
 * Indicadores (UC14) e meta de captação (UC19), só da equipe. A exceção é GET /metas/atual
 * (UC23), que a doadora também vê: só a meta e o total do BLH.
 */
@ApiTags('Indicadores')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Rota só da equipe.' })
@Controller()
export class IndicadoresController {
  constructor(private readonly indicadoresService: IndicadoresService) {}

  @Get('indicadores/resumo')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Resumo do mês: doadoras ativas, litros coletados e comparação com a meta' })
  @ApiBadRequestResponse({ type: RespostaErro })
  resumo(@Query() filtro: FiltroMesDto) {
    return this.indicadoresService.resumo(filtro.mes);
  }

  @Get('indicadores/coletas')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Relatório do período: atendimentos, volume, descarte, laboratório, por dia e por bairro (UC14)' })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Período inválido (data inicial depois da final, ou mais de 1 ano).' })
  coletas(@Query() filtros: FiltrosIndicadoresDto) {
    return this.indicadoresService.coletas(filtros);
  }

  // Antes de "metas/:mes", senão "atual" seria lido como mês.
  @Get('metas/atual')
  @ApiOperation({ summary: 'Meta de captação do mês e total captado pelo BLH (UC23; doadora e equipe)' })
  metaAtual() {
    return this.indicadoresService.metaAtual();
  }

  @Get('metas/:mes')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Meta de um mês (litrosMeta null = não definida)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  meta(@Param('mes', MesPipe) mes: string) {
    return this.indicadoresService.meta(mes);
  }

  @Put('metas/:mes')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Definir ou alterar a meta de captação do mês (UC19)' })
  @ApiBadRequestResponse({ type: RespostaErro })
  async definirMeta(@Param('mes', MesPipe) mes: string, @Body() dto: DefinirMetaDto) {
    const meta = await this.indicadoresService.definirMeta(mes, dto.litrosMeta);
    return Resposta.comMensagem(meta, 'Meta salva. Ela já aparece para as doadoras.');
  }
}
