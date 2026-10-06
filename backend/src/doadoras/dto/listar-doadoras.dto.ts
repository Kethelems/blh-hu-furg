import { ApiPropertyOptional } from '@nestjs/swagger';
import { StatusAptidao, StatusCadastro } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginacaoDto } from '../../common/dto/paginacao.dto';
import { textoOpcional } from '../../common/validators/transformacoes';

/** Filtros da lista de doadoras. Na URL tudo chega como texto; @Type converte os números. */
export class ListarDoadorasDto extends PaginacaoDto {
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

  /** Aptas e ativas sem entrega de kit. É calculado a partir das coletas, não é coluna do banco. */
  @ApiPropertyOptional({ description: 'true = aptas, ativas e ainda sem entrega de kit registrada.' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'Filtro "aguardando kit" inválido. Use true ou false.' })
  aguardandoKit?: boolean;
}
