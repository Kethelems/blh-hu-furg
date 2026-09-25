import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Health-check: confirma que a API está no ar E que o banco responde.
 * Não é módulo de negócio; é infraestrutura (a convenção já prevê health-check como rota pública).
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Verifica se a API e o banco de dados estão funcionando' })
  @ApiOkResponse({ schema: { example: { data: { status: 'ok', banco: 'conectado' } } } })
  @ApiServiceUnavailableResponse({ type: RespostaErro })
  async verificar() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException();
    }
    return { status: 'ok', banco: 'conectado' };
  }
}
