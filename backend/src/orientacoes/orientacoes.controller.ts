import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { FONTE_ORIENTACOES, ORIENTACOES } from './orientacoes.conteudo';

/**
 * Orientações sobre retirada, armazenamento e transporte do leite (UC05).
 * Pública: é conteúdo educativo, sem dado pessoal, e serve também a quem ainda está se cadastrando.
 */
@ApiTags('Orientações')
@Controller('orientacoes')
export class OrientacoesController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Orientações à doadora, com a norma técnica da rBLH de cada seção' })
  listar() {
    return { secoes: ORIENTACOES, fonte: FONTE_ORIENTACOES };
  }
}
