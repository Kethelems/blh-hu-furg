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
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';
import { IsDataPassada } from '../../common/validators/data.validator';
import { cepFormatado, digitosOpcionais, textoOpcional } from '../../common/validators/transformacoes';
import { HistoricoSaudeDto } from './historico-saude.dto';
import { LactenteDto } from './lactente.dto';
import { CORES_RACA, ESCOLARIDADES, ESTADOS_CIVIS, RENDAS_FAMILIARES } from './opcoes';

/**
 * Ficha de cadastro da doadora, dividida como as etapas do protótipo.
 * As mesmas classes são usadas pelo autocadastro (POST /auth/cadastro) e pelo cadastro feito
 * pela equipe (POST /doadoras), então uma regra de validação nunca fica diferente entre os dois.
 */

/** Identificação: os campos NN do modelo relacional (sem eles, o banco não aceita a doadora). */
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

  // Condições de moradia: NN em "doadora". São requisitos sanitários para a coleta domiciliar.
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

/** Dados cadastrais opcionais (etapas "Você" e "Moradia"). */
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

  @ApiPropertyOptional({ example: 'Rio Grande/RS' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Cidade inválida.' })
  @MaxLength(100, { message: 'A cidade deve ter no máximo 100 caracteres.' })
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

/** Saúde e bebê(s): vão para tabelas próprias (historico_saude e lactente). */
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

/** Ficha completa, sem senha: cadastro feito pela EQUIPE (UC08), para doadora sem acesso ao app. */
export class FichaDoadoraDto extends IntersectionType(IdentificacaoDto, DadosCadastraisDto, SaudeEBebeDto) {}

/**
 * "Data da doação anterior" só faz sentido se ela já doou. Se jaDoouAntes vier false junto
 * com uma data, a combinação é contraditória → 400.
 */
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
