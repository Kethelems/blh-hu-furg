import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { PaginacaoDto } from '../common/dto/paginacao.dto';
import { IsDataPassada, IsDataValida } from '../common/validators/data.validator';
import { textoOpcional } from '../common/validators/transformacoes';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const MENSAGEM_HORA = 'Hora inválida. Use HH:MM (ex.: 08:30).';

/**
 * Temperatura em °C, uma casa (colunas decimal(4,1)), numa faixa que cobre freezer e verão.
 * No applyDecorators o primeiro validador da lista é o erro mostrado: o tipo vem antes dos limites.
 */
const Temperatura = (campo: string) =>
  applyDecorators(
    IsOptional(),
    Type(() => Number),
    IsNumber({ maxDecimalPlaces: 1 }, { message: `Informe a ${campo} em °C, com no máximo uma casa decimal.` }),
    Min(-30, { message: `A ${campo} deve ser de no mínimo -30 °C.` }),
    Max(40, { message: `A ${campo} deve ser de no máximo 40 °C.` }),
  );

export class CaixaTermicaDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Número da caixa inválido.' })
  @Max(999, { message: 'Número da caixa inválido.' })
  @IsInt({ message: 'Número da caixa inválido.' })
  numero?: number | null;

  @ApiPropertyOptional({ example: 4 })
  @Temperatura('temperatura de saída da caixa')
  temperaturaSaida?: number | null;

  @ApiPropertyOptional({ example: 5.5 })
  @Temperatura('temperatura de chegada da caixa')
  temperaturaChegada?: number | null;
}

/** UC18: fechamento da rota do dia. Coerência entre km e horários é conferida no Service. */
export class CriarRelatorioRotaDto {
  @ApiProperty({ example: '2026-10-12', description: 'AAAA-MM-DD (não pode ser no futuro)' })
  @IsDataPassada({ message: 'Informe a data da rota (não pode ser no futuro).' })
  data!: string;

  @ApiPropertyOptional({ example: 'ABC1D23', description: 'Placa antiga (ABC-1234) ou Mercosul (ABC1D23).' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() || null : value))
  @Matches(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/, { message: 'Placa inválida. Use o formato ABC-1234 ou ABC1D23.' })
  placaVeiculo?: string | null;

  @ApiProperty({ example: 'Enf. Ana' })
  @Transform(textoOpcional)
  @MaxLength(150, { message: 'O nome do profissional deve ter no máximo 150 caracteres.' })
  @IsString({ message: 'Informe o profissional que fez a rota.' })
  profissional1!: string;

  @ApiPropertyOptional({ example: 'Motorista João' })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(150, { message: 'O nome do profissional deve ter no máximo 150 caracteres.' })
  @IsString({ message: 'Profissional 2 inválido.' })
  profissional2?: string | null;

  @ApiPropertyOptional({ example: 45210 })
  @IsOptional()
  @Type(() => Number)
  @Min(0, { message: 'Quilometragem inicial inválida.' })
  // Hodômetro de carro: até 7 dígitos.
  @Max(9_999_999, { message: 'Quilometragem inicial inválida.' })
  @IsInt({ message: 'Quilometragem inicial inválida (só números inteiros).' })
  kmInicial?: number | null;

  @ApiPropertyOptional({ example: 45262 })
  @IsOptional()
  @Type(() => Number)
  @Min(0, { message: 'Quilometragem final inválida.' })
  @Max(9_999_999, { message: 'Quilometragem final inválida.' })
  @IsInt({ message: 'Quilometragem final inválida (só números inteiros).' })
  kmFinal?: number | null;

  @ApiPropertyOptional({ example: '13:30' })
  @IsOptional()
  @Transform(textoOpcional)
  @Matches(HORA, { message: MENSAGEM_HORA })
  horaSaida?: string | null;

  @ApiPropertyOptional({ example: '17:10' })
  @IsOptional()
  @Transform(textoOpcional)
  @Matches(HORA, { message: MENSAGEM_HORA })
  horaRetorno?: string | null;

  @ApiPropertyOptional({ example: 4 })
  @Temperatura('temperatura de saída do veículo')
  temperaturaSaidaVeiculo?: number | null;

  @ApiPropertyOptional({ example: 6 })
  @Temperatura('temperatura de chegada do veículo')
  temperaturaChegadaVeiculo?: number | null;

  @ApiPropertyOptional({ example: 6, description: 'Vem preenchido com as coletas em casa do dia.' })
  @IsOptional()
  @Type(() => Number)
  @Min(0, { message: 'Total de visitas inválido.' })
  @Max(999, { message: 'Total de visitas inválido.' })
  @IsInt({ message: 'Total de visitas inválido.' })
  totalVisitasEfetuadas?: number | null;

  @ApiPropertyOptional({ example: 1350, description: 'ml. Vem preenchido com as coletas em casa do dia.' })
  @IsOptional()
  @Type(() => Number)
  @Max(999999.9, { message: 'Volume total inválido.' })
  @Min(0, { message: 'Volume total inválido.' })
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'Informe o volume em ml, com no máximo uma casa decimal.' })
  volumeTotalLeiteMl?: number | null;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(500, { message: 'As observações devem ter no máximo 500 caracteres.' })
  @IsString({ message: 'Observações inválidas.' })
  observacoes?: string | null;

  @ApiPropertyOptional({ type: [CaixaTermicaDto] })
  @IsOptional()
  @IsArray({ message: 'Caixas térmicas inválidas.' })
  @ArrayMaxSize(10, { message: 'No máximo 10 caixas térmicas por rota.' })
  @ValidateNested({ each: true })
  @Type(() => CaixaTermicaDto)
  caixas?: CaixaTermicaDto[];
}

export class SugestaoRotaDto {
  @ApiProperty({ example: '2026-10-12' })
  @IsDataValida({ message: 'Informe uma data válida.' })
  data!: string;
}

export class ListarRelatoriosRotaDto extends PaginacaoDto {}
