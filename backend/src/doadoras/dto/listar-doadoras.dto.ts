import { ApiPropertyOptional } from '@nestjs/swagger';
import { StatusAptidao, StatusCadastro } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { textoOpcional } from '../../common/validators/transformacoes';

/**
 * Filtros de GET /doadoras (tela "Doadoras" da equipe: busca + abas por status).
 * Os valores chegam pela URL (query string) sempre como texto; o @Type(() => Number)
 * converte "2" em 2 antes de validar.
 */
export class ListarDoadorasDto {
  @ApiPropertyOptional({ description: 'Busca por nome, bairro ou CPF.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Busca inválida.' })
  @MaxLength(100, { message: 'A busca deve ter no máximo 100 caracteres.' })
  busca?: string;

  @ApiPropertyOptional({ enum: StatusCadastro })
  @IsOptional()
  @IsEnum(StatusCadastro, { message: 'Filtro de status do cadastro inválido.' })
  statusCadastro?: StatusCadastro;

  @ApiPropertyOptional({ enum: StatusAptidao })
  @IsOptional()
  @IsEnum(StatusAptidao, { message: 'Filtro de aptidão inválido.' })
  statusAptidao?: StatusAptidao;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Página inválida.' })
  @Min(1, { message: 'Página inválida.' })
  page: number = 1;

  // Máximo de 100 por página: impede que um único pedido traga o banco inteiro.
  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Tamanho de página inválido.' })
  @Min(1, { message: 'Tamanho de página inválido.' })
  @Max(100, { message: 'O tamanho de página deve ser no máximo 100.' })
  pageSize: number = 20;
}
