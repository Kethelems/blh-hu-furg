import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { PublicarBannerDto } from './banner.dto';
import { BannerService } from './banner.service';

/** Banner de campanha (UC20): a equipe publica; a doadora vê na Home. */
@ApiTags('Banner de campanha')
@ApiBearerAuth()
@Controller('banner')
export class BannerController {
  constructor(private readonly bannerService: BannerService) {}

  @Get()
  @ApiOperation({ summary: 'Banner ativo (null se não houver)' })
  atual() {
    return this.bannerService.atual();
  }

  @Post()
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Publicar banner; o anterior é desativado' })
  @ApiBadRequestResponse({ type: RespostaErro })
  @ApiForbiddenResponse({ type: RespostaErro })
  async publicar(@Body() dto: PublicarBannerDto) {
    return Resposta.comMensagem(await this.bannerService.publicar(dto), 'Banner publicado. Ele já aparece na tela inicial das doadoras.');
  }

  @Patch('desativar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Tirar o banner do ar (não exclui o registro)' })
  @ApiForbiddenResponse({ type: RespostaErro })
  async desativar() {
    return Resposta.comMensagem(await this.bannerService.desativar(), 'Banner retirado da tela das doadoras.');
  }
}
