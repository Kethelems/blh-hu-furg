import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { IdPipe } from '../common/pipes/id.pipe';
import { CertificadosService } from './certificados.service';

/** Certificado de doadora (UC21: equipe, e a própria doadora ao sair) e resumo das doações (UC07, a própria doadora e a equipe). */
@ApiTags('Certificado de doadora')
@ApiBearerAuth()
@Controller()
export class CertificadosController {
  constructor(private readonly service: CertificadosService) {}

  @Get('doadoras/:id/certificado')
  @ApiOperation({ summary: 'Dados do certificado: nome, matrícula, período e volume total doado (doadora: o próprio; equipe: qualquer um)' })
  @ApiForbiddenResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  dados(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.service.dados(id, usuario);
  }

  @Get('doadoras/:id/doacoes/resumo')
  @ApiOperation({ summary: 'Resumo das doações (doadora: só o dela; equipe: de qualquer uma)' })
  @ApiForbiddenResponse({ type: RespostaErro })
  @ApiNotFoundResponse({ type: RespostaErro })
  resumo(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.service.resumo(id, usuario);
  }
}
