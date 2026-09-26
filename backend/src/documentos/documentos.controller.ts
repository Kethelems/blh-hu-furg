import { Body, Controller, Get, Header, Param, Patch, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiProduces,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator';
import { Resposta } from '../common/dto/resposta';
import { RespostaErro } from '../common/dto/resposta-erro.dto';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { IdPipe } from '../common/pipes/id.pipe';
import { DocumentosService } from './documentos.service';
import { AnalisarDocumentoDto, DefinirAptidaoDto, EnviarDocumentoDto } from './dto/documentos.dto';
import { TAMANHO_MAXIMO_BYTES } from './tipo-arquivo';

const MENSAGEM_APTIDAO = {
  apta: 'Doadora aprovada. Os exames valem por 6 meses.',
  nao_apta: 'Aptidão atualizada para "não apta". O motivo foi enviado à doadora como mensagem.',
  pendente: 'Aptidão atualizada para "em análise".',
} as const;

/**
 * Documentos e aptidão (UC03, UC09). Sem @Roles: doadora (só os próprios) ou equipe.
 * @Roles('equipe'): análise do documento e definição de aptidão.
 */
@ApiTags('Documentos e aptidão')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: RespostaErro, description: 'Sem permissão (doadora acessando outra, ou rota da equipe).' })
@Controller()
export class DocumentosController {
  constructor(private readonly documentosService: DocumentosService) {}

  @Post('doadoras/:id/documentos')
  // O upload chega como multipart/form-data. O limite de tamanho é aplicado JÁ NA LEITURA:
  // um arquivo de 500 MB é cortado ao passar de 10 MB, sem ocupar a memória da API.
  @UseInterceptors(FileInterceptor('arquivo', { limits: { fileSize: TAMANHO_MAXIMO_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Enviar documento ou exame (JPG, PNG ou PDF, até 10 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo', 'tipoDocumento'],
      properties: {
        arquivo: { type: 'string', format: 'binary' },
        tipoDocumento: { type: 'string', enum: ['carteira_gestante', 'exame_laboratorial', 'outro'] },
      },
    },
  })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Sem arquivo, formato não aceito ou tipo de documento inválido.' })
  @ApiPayloadTooLargeResponse({ type: RespostaErro, description: 'Arquivo maior que 10 MB.' })
  @ApiNotFoundResponse({ type: RespostaErro })
  async enviar(
    @Param('id', IdPipe) id: number,
    @Body() dto: EnviarDocumentoDto,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    const documento = await this.documentosService.enviar(id, dto.tipoDocumento, arquivo, usuario);
    return Resposta.comMensagem(documento, 'Documento enviado. A equipe do BLH vai analisar.');
  }

  @Get('doadoras/:id/documentos')
  @ApiOperation({ summary: 'Listar documentos da doadora (sem o conteúdo dos arquivos)' })
  @ApiNotFoundResponse({ type: RespostaErro })
  listar(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.documentosService.listar(id, usuario);
  }

  @Get('documentos/:id/arquivo')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Baixar o arquivo (a própria doadora ou a equipe)' })
  @ApiProduces('application/pdf', 'image/png', 'image/jpeg')
  @ApiNotFoundResponse({ type: RespostaErro })
  async baixar(@Param('id', IdPipe) id: number, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const { conteudo, tipo, nome } = await this.documentosService.baixar(id, usuario);
    // StreamableFile: a resposta é o próprio arquivo, e não JSON.
    // "inline" = abre na tela em vez de forçar download. no-store = não guardar cópia em cache,
    // porque é dado de saúde (RNF08).
    return new StreamableFile(conteudo, {
      type: tipo.mime,
      disposition: `inline; filename="${nome}"`,
    });
  }

  @Patch('documentos/:id/analisar')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Marcar documento como analisado ou pendente' })
  @ApiNotFoundResponse({ type: RespostaErro })
  async analisar(@Param('id', IdPipe) id: number, @Body() dto: AnalisarDocumentoDto) {
    const documento = await this.documentosService.analisar(id, dto.statusAnalise);
    return Resposta.comMensagem(documento, dto.statusAnalise === 'analisado' ? 'Documento marcado como analisado.' : 'Documento voltou para pendente.');
  }

  @Patch('doadoras/:id/aptidao')
  @Roles('equipe')
  @ApiOperation({ summary: '(Equipe) Definir aptidão da doadora: apta, não apta ou pendente (UC09)' })
  @ApiBadRequestResponse({ type: RespostaErro, description: 'Falta a matrícula (1ª aprovação) ou o motivo (não apta).' })
  @ApiConflictResponse({ type: RespostaErro, description: 'Matrícula já pertence a outra doadora.' })
  @ApiUnprocessableEntityResponse({ type: RespostaErro, description: 'Tentativa de trocar a matrícula já atribuída.' })
  @ApiNotFoundResponse({ type: RespostaErro })
  async definirAptidao(
    @Param('id', IdPipe) id: number,
    @Body() dto: DefinirAptidaoDto,
    @UsuarioAtual() equipe: UsuarioAutenticado,
  ) {
    const doadora = await this.documentosService.definirAptidao(id, dto, equipe);
    return Resposta.comMensagem(doadora, MENSAGEM_APTIDAO[dto.statusAptidao]);
  }
}
