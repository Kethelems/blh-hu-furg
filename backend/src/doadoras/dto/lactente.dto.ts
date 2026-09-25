import { ApiPropertyOptional } from '@nestjs/swagger';
import { Sexo } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { IsDataPassada } from '../../common/validators/data.validator';
import { digitosOpcionais, textoOpcional } from '../../common/validators/transformacoes';

/**
 * Dados do bebê (etapa "Bebê" do cadastro, ficha de lactente). Uma doadora pode ter mais de
 * um lactente: gestação gemelar, ou um novo bebê quando o cadastro é reativado.
 * Todos os campos são opcionais no modelo relacional, por isso o mesmo DTO serve para criar
 * e para editar (na edição, só muda o que for enviado).
 */
export class LactenteDto {
  @ApiPropertyOptional({ example: 'Helena' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Nome do bebê inválido.' })
  @MaxLength(150, { message: 'O nome do bebê deve ter no máximo 150 caracteres.' })
  nome?: string | null;

  @ApiPropertyOptional({ example: '2026-03-10' })
  @IsOptional()
  @IsDataPassada({ message: 'Informe uma data de nascimento do bebê válida (AAAA-MM-DD).' })
  dataNascimento?: string | null;

  @ApiPropertyOptional({ enum: Sexo })
  @IsOptional()
  @IsEnum(Sexo, { message: 'Sexo do bebê inválido.' })
  sexo?: Sexo | null;

  @ApiPropertyOptional({ example: '38 sem + 2 dias' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Idade gestacional inválida.' })
  @MaxLength(20, { message: 'A idade gestacional deve ter no máximo 20 caracteres.' })
  idadeGestacional?: string | null;

  @ApiPropertyOptional({ example: 3.25, description: 'Quilos' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Informe o peso ao nascer em quilos (ex.: 3.250).' })
  @Min(0.2, { message: 'Confira o peso ao nascer (em quilos, ex.: 3.250).' })
  @Max(7, { message: 'Confira o peso ao nascer (em quilos, ex.: 3.250).' })
  pesoNascer?: number | null;

  @ApiPropertyOptional({ example: 49.5, description: 'Centímetros' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'Informe o comprimento em centímetros (ex.: 49.5).' })
  @Min(20, { message: 'Confira o comprimento (em centímetros).' })
  @Max(70, { message: 'Confira o comprimento (em centímetros).' })
  comprimento?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: 'Informe sim ou não para amamentação materna.' })
  amamentacaoMaterna?: boolean | null;

  @ApiPropertyOptional({ example: '898001234567890', description: 'Cartão SUS do bebê (15 dígitos).' })
  @IsOptional()
  @Transform(digitosOpcionais)
  @Matches(/^\d{15}$/, { message: 'O Cartão SUS do bebê deve ter 15 dígitos.' })
  cns?: string | null;

  @ApiPropertyOptional({ description: 'Prontuário/óbito, se houver.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'PO inválido.' })
  @MaxLength(30, { message: 'O PO deve ter no máximo 30 caracteres.' })
  po?: string | null;
}
