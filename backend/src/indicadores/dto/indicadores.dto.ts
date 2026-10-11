import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { IsDataValida } from '../../common/validators/data.validator';
import { textoOpcional } from '../../common/validators/transformacoes';

/** "AAAA-MM", com mês de 01 a 12 (formato de meta_mensal.mes_referencia). */
export const FORMATO_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MENSAGEM_MES = 'Mês inválido. Use o formato AAAA-MM (ex.: 2026-10).';

const MAXIMO_LITROS_META = 9999.99; // coluna decimal(6,2)

/** Filtros do relatório de coletas (UC14). A ordem das datas é conferida no Service (400). */
export class FiltrosIndicadoresDto {
  @ApiProperty({ example: '2026-10-01', description: 'AAAA-MM-DD' })
  @IsDataValida({ message: 'Informe a data inicial do período.' })
  dataInicio!: string;

  @ApiProperty({ example: '2026-10-31', description: 'AAAA-MM-DD' })
  @IsDataValida({ message: 'Informe a data final do período.' })
  dataFim!: string;

  @ApiPropertyOptional({ example: 'Centro', description: 'Parte do nome do bairro da coleta.' })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(100, { message: 'O bairro deve ter no máximo 100 caracteres.' })
  @IsString({ message: 'Bairro inválido.' })
  bairro?: string | null;

  @ApiPropertyOptional({ example: 'Rio Grande/RS', description: 'Cidade do cadastro da doadora.' })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(100, { message: 'A cidade deve ter no máximo 100 caracteres.' })
  @IsString({ message: 'Cidade inválida.' })
  cidade?: string | null;
}

/** Mês do resumo; sem ele, vale o mês atual. */
export class FiltroMesDto {
  @ApiPropertyOptional({ example: '2026-10', description: 'AAAA-MM. Padrão: mês atual.' })
  @IsOptional()
  @Matches(FORMATO_MES, { message: MENSAGEM_MES })
  mes?: string;
}

/** UC19: meta de captação do mês, em litros. */
export class DefinirMetaDto {
  @ApiProperty({ example: 100, description: 'Litros. Até duas casas decimais.' })
  @Type(() => Number)
  @Max(MAXIMO_LITROS_META, { message: 'A meta deve ser de no máximo 9.999,99 litros.' })
  @Min(0.01, { message: 'A meta deve ser maior que zero.' })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe a meta em litros (ex.: 100 ou 85,5).' })
  litrosMeta!: number;
}
