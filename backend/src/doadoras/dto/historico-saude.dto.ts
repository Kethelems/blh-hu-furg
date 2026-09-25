import { ApiPropertyOptional } from '@nestjs/swagger';
import { MotivoBusca, ResultadoExame, TipoParto } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { IsDataPassada } from '../../common/validators/data.validator';
import { textoOpcional } from '../../common/validators/transformacoes';

const decimal = (casas: number) => ({ maxDecimalPlaces: casas, allowNaN: false, allowInfinity: false });

/**
 * Histórico de saúde (etapa "Saúde" do cadastro). Dado clínico sensível (RNF08): tabela
 * separada de "doadora" e acessado só por rota própria, nunca junto com o cadastro.
 *
 * Todos os campos são opcionais, como no modelo relacional: a doadora pode não saber
 * algum dado do pré-natal. Os limites numéricos seguram erros de digitação (ex.: "165"
 * no lugar de "1,65" m), e as casas decimais seguem o tipo de cada coluna no banco.
 */
export class HistoricoSaudeDto {
  @ApiPropertyOptional({ enum: TipoParto })
  @IsOptional()
  @IsEnum(TipoParto, { message: 'Tipo de parto inválido.' })
  tipoParto?: TipoParto | null;

  @ApiPropertyOptional({ example: '2026-03-10' })
  @IsOptional()
  @IsDataPassada({ message: 'Informe uma data do parto válida (AAAA-MM-DD).' })
  dataParto?: string | null;

  @ApiPropertyOptional({ example: 'HU-FURG' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Local do pré-natal inválido.' })
  @MaxLength(150, { message: 'O local do pré-natal deve ter no máximo 150 caracteres.' })
  localPreNatal?: string | null;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @IsInt({ message: 'O número de consultas deve ser um número inteiro.' })
  @Min(0, { message: 'O número de consultas não pode ser negativo.' })
  @Max(50, { message: 'Confira o número de consultas do pré-natal.' })
  numeroConsultasPreNatal?: number | null;

  @ApiPropertyOptional({ example: 'Pública' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Rede de pré-natal inválida.' })
  @MaxLength(100, { message: 'A rede de pré-natal deve ter no máximo 100 caracteres.' })
  redePreNatal?: string | null;

  @ApiPropertyOptional({ example: '38 sem + 2 dias' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Idade gestacional inválida.' })
  @MaxLength(20, { message: 'A idade gestacional deve ter no máximo 20 caracteres.' })
  idadeGestacionalParto?: string | null;

  @ApiPropertyOptional({ example: 1.65, description: 'Metros' })
  @IsOptional()
  @IsNumber(decimal(2), { message: 'Informe a altura em metros (ex.: 1.65).' })
  @Min(1, { message: 'Confira a altura: informe em metros (ex.: 1.65).' })
  @Max(2.2, { message: 'Confira a altura: informe em metros (ex.: 1.65).' })
  altura?: number | null;

  @ApiPropertyOptional({ example: 58, description: 'Quilos' })
  @IsOptional()
  @IsNumber(decimal(2), { message: 'Informe o peso inicial em quilos.' })
  @Min(30, { message: 'Confira o peso inicial (em quilos).' })
  @Max(250, { message: 'Confira o peso inicial (em quilos).' })
  pesoGestacionalInicial?: number | null;

  @ApiPropertyOptional({ example: 68, description: 'Quilos' })
  @IsOptional()
  @IsNumber(decimal(2), { message: 'Informe o peso final em quilos.' })
  @Min(30, { message: 'Confira o peso final (em quilos).' })
  @Max(250, { message: 'Confira o peso final (em quilos).' })
  pesoGestacionalFinal?: number | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para tabagismo.' })
  tabagismo?: boolean | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para etilismo.' })
  etilismo?: boolean | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para uso de drogas ilícitas.' })
  drogasIlicitas?: boolean | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para medicação em uso.' })
  medicacaoUso?: boolean | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para transfusão sanguínea.' })
  transfusaoSanguinea?: boolean | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean({ message: 'Informe sim ou não para intercorrências na gestação.' })
  intercorrenciasGestacao?: boolean | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado de HIV inválido.' })
  exameHiv?: ResultadoExame | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado de sífilis inválido.' })
  exameSifilis?: ResultadoExame | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado de hepatite B inválido.' })
  exameHbsag?: ResultadoExame | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado de HTLV inválido.' })
  exameHtlv?: ResultadoExame | null;

  @ApiPropertyOptional({ example: 12.5, description: 'g/dL' })
  @IsOptional()
  @IsNumber(decimal(1), { message: 'Informe a hemoglobina em g/dL (ex.: 12.5).' })
  @Min(0, { message: 'Confira o valor da hemoglobina (g/dL).' })
  @Max(30, { message: 'Confira o valor da hemoglobina (g/dL).' })
  hemoglobina?: number | null;

  @ApiPropertyOptional({ example: 38, description: '%' })
  @IsOptional()
  @IsNumber(decimal(1), { message: 'Informe o hematócrito em % (ex.: 38).' })
  @Min(0, { message: 'Confira o valor do hematócrito (%).' })
  @Max(100, { message: 'Confira o valor do hematócrito (%).' })
  hematocrito?: number | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado do teste rápido inválido.' })
  testeRapidoCo?: ResultadoExame | null;

  @ApiPropertyOptional({ enum: ResultadoExame }) @IsOptional() @IsEnum(ResultadoExame, { message: 'Resultado do FTA-ABS inválido.' })
  ftaAbs?: ResultadoExame | null;

  @ApiPropertyOptional({ enum: MotivoBusca })
  @IsOptional()
  @IsEnum(MotivoBusca, { message: 'Motivo de busca inválido.' })
  motivoBusca?: MotivoBusca | null;

  @ApiPropertyOptional({ description: 'Autodeclaração: tem leite excedente após amamentar o bebê.' })
  @IsOptional()
  @IsBoolean({ message: 'Informe sim ou não para leite excedente.' })
  declaraLeiteExcedente?: boolean | null;
}
