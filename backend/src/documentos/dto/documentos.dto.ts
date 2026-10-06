import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StatusAnalise, StatusAptidao, TipoDocumento } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { textoOpcional } from '../../common/validators/transformacoes';

/** Campos que acompanham o arquivo no upload. */
export class EnviarDocumentoDto {
  @ApiProperty({ enum: TipoDocumento, example: 'exame_laboratorial' })
  @IsEnum(TipoDocumento, { message: 'Tipo de documento inválido. Use carteira_gestante, exame_laboratorial ou outro.' })
  tipoDocumento!: TipoDocumento;
}

/** Marca o documento como analisado ou pendente. */
export class AnalisarDocumentoDto {
  @ApiProperty({ enum: StatusAnalise, example: 'analisado' })
  @IsEnum(StatusAnalise, { message: 'Situação da análise inválida. Use analisado ou pendente.' })
  statusAnalise!: StatusAnalise;
}

/**
 * UC09: aptidão. A matrícula é informada na primeira aprovação; o motivo vira mensagem da equipe
 * (UC16) e é obrigatório em "não apta".
 */
export class DefinirAptidaoDto {
  @ApiProperty({ enum: StatusAptidao, example: 'apta' })
  @IsEnum(StatusAptidao, { message: 'Aptidão inválida. Use apta, nao_apta ou pendente.' })
  statusAptidao!: StatusAptidao;

  @ApiPropertyOptional({ example: '0142', description: 'Matrícula atribuída pela equipe na primeira aprovação.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Matrícula inválida.' })
  @Length(1, 20, { message: 'A matrícula deve ter no máximo 20 caracteres.' })
  @Matches(/^[A-Za-z0-9./-]+$/, { message: 'A matrícula deve ter só letras, números, ponto, barra ou hífen.' })
  matricula?: string | null;

  @ApiPropertyOptional({ example: 'O exame de HTLV está ilegível. Envie uma nova foto, por favor.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Motivo inválido.' })
  @MaxLength(2000, { message: 'O motivo deve ter no máximo 2000 caracteres.' })
  motivo?: string | null;
}
