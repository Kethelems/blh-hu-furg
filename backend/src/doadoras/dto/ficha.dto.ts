import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
  ValidationArguments,
  registerDecorator,
} from 'class-validator';
import { CIDADES_ATENDIDAS } from '../../coletas/rotas';
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';
import { IsDataPassada } from '../../common/validators/data.validator';
import { cepFormatado, digitosOpcionais, textoOpcional } from '../../common/validators/transformacoes';
import { HistoricoSaudeDto } from './historico-saude.dto';
import { LactenteDto } from './lactente.dto';
import { CORES_RACA, ESCOLARIDADES, ESTADOS_CIVIS, RENDAS_FAMILIARES } from './opcoes';

/** Ficha de cadastro da doadora, usada no autocadastro e no cadastro pela equipe. */

/** Identificação (campos obrigatórios no banco). */
export class IdentificacaoDto {
  @ApiProperty({ example: 'Maria da Silva' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Informe o nome completo.' })
  @Length(3, 150, { message: 'O nome deve ter entre 3 e 150 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 'maria@email.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(160, { message: 'O e-mail deve ter no máximo 160 caracteres.' })
  email!: string;

  @ApiProperty({ example: '529.982.247-25', description: 'Com ou sem pontuação; gravado só com os 11 dígitos.' })
  @Transform(({ value }) => somenteDigitos(value))
  @IsCpf({ message: 'Informe um CPF válido.' })
  cpf!: string;

  @ApiProperty({ example: '1995-04-20', description: 'Formato AAAA-MM-DD.' })
  @IsDataPassada({ message: 'Informe uma data de nascimento válida (AAAA-MM-DD).' })
  dataNascimento!: string;

  @ApiPropertyOptional({ example: '(53) 99999-8888' })
  @IsOptional()
  @Transform(digitosOpcionais)
  @Matches(/^\d{10,11}$/, { message: 'Informe um telefone válido com DDD.' })
  telefone?: string | null;

  // Condições de moradia: obrigatórias, por serem requisitos para a coleta domiciliar.
  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem água encanada.' })
  aguaEncanada!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem rede de esgoto (ou poço/fossa).' })
  redeEsgoto!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem refrigerador/freezer.' })
  possuiFreezer!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem energia elétrica.' })
  energiaEletrica!: boolean;
}

/** Dados cadastrais opcionais. */
export class DadosCadastraisDto {
  @ApiPropertyOptional({ example: 'Ana da Silva' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Nome da mãe inválido.' })
  @MaxLength(150, { message: 'O nome da mãe deve ter no máximo 150 caracteres.' })
  nomeMae?: string | null;

  @ApiPropertyOptional({ example: '000123' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Prontuário inválido.' })
  @MaxLength(30, { message: 'O prontuário deve ter no máximo 30 caracteres.' })
  prontuario?: string | null;

  @ApiPropertyOptional({ example: '898001234567890', description: 'Cartão SUS (15 dígitos).' })
  @IsOptional()
  @Transform(digitosOpcionais)
  @Matches(/^\d{15}$/, { message: 'O Cartão SUS deve ter 15 dígitos.' })
  cns?: string | null;

  @ApiPropertyOptional({ enum: CORES_RACA })
  @IsOptional()
  @IsIn(CORES_RACA, { message: 'Cor/raça inválida.' })
  corRaca?: string | null;

  @ApiPropertyOptional({ enum: ESTADOS_CIVIS })
  @IsOptional()
  @IsIn(ESTADOS_CIVIS, { message: 'Estado civil inválido.' })
  estadoCivil?: string | null;

  @ApiPropertyOptional({ enum: ESCOLARIDADES })
  @IsOptional()
  @IsIn(ESCOLARIDADES, { message: 'Escolaridade inválida.' })
  escolaridade?: string | null;

  @ApiPropertyOptional({ example: 'Professora' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Profissão inválida.' })
  @MaxLength(100, { message: 'A profissão deve ter no máximo 100 caracteres.' })
  profissao?: string | null;

  @ApiPropertyOptional({ example: 'Pelotas/RS' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Naturalidade inválida.' })
  @MaxLength(100, { message: 'A naturalidade deve ter no máximo 100 caracteres.' })
  naturalidade?: string | null;

  @ApiPropertyOptional({ example: '96200-000' })
  @IsOptional()
  @Transform(cepFormatado)
  @Matches(/^\d{5}-\d{3}$/, { message: 'Informe um CEP válido (8 dígitos).' })
  cep?: string | null;

  @ApiPropertyOptional({ example: 'Rua General Osório, 320' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Endereço inválido.' })
  @MaxLength(255, { message: 'O endereço deve ter no máximo 255 caracteres.' })
  endereco?: string | null;

  @ApiPropertyOptional({ example: 'Apto 402' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Complemento inválido.' })
  @MaxLength(100, { message: 'O complemento deve ter no máximo 100 caracteres.' })
  complemento?: string | null;

  @ApiPropertyOptional({ example: 'Centro' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Bairro inválido.' })
  @MaxLength(100, { message: 'O bairro deve ter no máximo 100 caracteres.' })
  bairro?: string | null;

  @ApiPropertyOptional({ example: 'Rio Grande/RS', enum: CIDADES_ATENDIDAS })
  @IsOptional()
  @Transform(textoOpcional)
  // Só as cidades atendidas: a coleta em casa e os postos dependem da cidade.
  @IsIn(CIDADES_ATENDIDAS, { message: 'O BLH atende doadoras de Rio Grande, Pelotas e São José do Norte. Escolha uma dessas cidades.' })
  cidade?: string | null;

  @ApiPropertyOptional({ example: 'Perto do mercado X' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Ponto de referência inválido.' })
  @MaxLength(150, { message: 'O ponto de referência deve ter no máximo 150 caracteres.' })
  pontoReferencia?: string | null;

  @ApiPropertyOptional({ enum: RENDAS_FAMILIARES })
  @IsOptional()
  @IsIn(RENDAS_FAMILIARES, { message: 'Renda familiar inválida.' })
  rendaFamiliar?: string | null;

  @ApiPropertyOptional({ description: 'Já doou no BLH/HU antes?' })
  @IsOptional()
  @IsBoolean({ message: 'Informe se já doou no BLH antes.' })
  jaDoouAntes?: boolean | null;

  @ApiPropertyOptional({ example: '2024-05-01', description: 'Só quando jaDoouAntes = true.' })
  @IsOptional()
  @IsDataPassada({ message: 'Informe uma data da doação anterior válida (AAAA-MM-DD).' })
  @SoComDoacaoAnterior({ message: 'Só informe a data da doação anterior se já doou antes.' })
  dataDoacaoAnterior?: string | null;
}

/** Saúde e bebês, gravados em tabelas próprias. */
export class SaudeEBebeDto {
  @ApiPropertyOptional({ type: HistoricoSaudeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => HistoricoSaudeDto)
  historicoSaude?: HistoricoSaudeDto;

  @ApiPropertyOptional({ type: [LactenteDto] })
  @IsOptional()
  @IsArray({ message: 'Lista de bebês inválida.' })
  @ArrayMaxSize(10, { message: 'Informe no máximo 10 bebês.' })
  @ValidateNested({ each: true })
  @Type(() => LactenteDto)
  lactentes?: LactenteDto[];
}

/** Ficha completa sem senha: cadastro pela equipe (UC08). */
export class FichaDoadoraDto extends IntersectionType(IdentificacaoDto, DadosCadastraisDto, SaudeEBebeDto) {}

/** A data da doação anterior só vale se ela já doou. */
function SoComDoacaoAnterior(opcoes: { message: string }) {
  return (objeto: object, propriedade: string) =>
    registerDecorator({
      name: 'soComDoacaoAnterior',
      target: objeto.constructor,
      propertyName: propriedade,
      options: opcoes,
      validator: {
        validate: (valor: unknown, argumentos: ValidationArguments) =>
          valor === null || valor === undefined || (argumentos.object as DadosCadastraisDto).jaDoouAntes !== false,
      },
    });
}
