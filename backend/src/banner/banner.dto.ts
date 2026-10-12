import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { textoOpcional } from '../common/validators/transformacoes';

/** UC20: frase obrigatória e link de imagem opcional (sem envio de arquivo). */
export class PublicarBannerDto {
  @ApiProperty({ example: 'Agosto Dourado: doe leite humano e ajude a salvar vidas!', maxLength: 255 })
  @Transform(textoOpcional)
  @MaxLength(255, { message: 'A frase deve ter no máximo 255 caracteres.' })
  @IsString({ message: 'Escreva a frase da campanha.' })
  texto!: string;

  @ApiPropertyOptional({ example: 'https://exemplo.org/campanha.jpg', maxLength: 255 })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(255, { message: 'O link da imagem deve ter no máximo 255 caracteres.' })
  // https: o celular bloqueia imagem em link sem segurança (http).
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'O link da imagem precisa começar com https://.' })
  imagemUrl?: string | null;
}
