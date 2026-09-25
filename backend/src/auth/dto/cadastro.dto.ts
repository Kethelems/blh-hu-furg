import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';
import { IsDataPassada } from '../../common/validators/data.validator';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emailNormalizado = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/**
 * Autocadastro da DOADORA (cria usuario + doadora).
 *
 * Os campos pedidos aqui são só os obrigatórios (NN) no modelo relacional: sem eles o banco
 * não aceita a linha em "doadora". O restante do questionário (endereço, dados socioeconômicos,
 * histórico de saúde, lactentes) é completado no módulo Doadora.
 *
 * Não existe campo "perfil" nem "tipo": este cadastro SEMPRE cria doadora. A conta da equipe
 * é única e compartilhada e não pode ser criada por uma rota pública (regra "Conta administrativa").
 * Como o ValidationPipe usa forbidNonWhitelisted, quem tentar enviar "tipo", "matricula" ou
 * "statusAptidao" recebe 400.
 */
export class CadastroDto {
  @ApiProperty({ example: 'Maria da Silva' })
  @Transform(aparar)
  @IsString({ message: 'Informe seu nome completo.' })
  @Length(3, 150, { message: 'O nome deve ter entre 3 e 150 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 'maria@email.com' })
  @Transform(emailNormalizado)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(160, { message: 'O e-mail deve ter no máximo 160 caracteres.' })
  email!: string;

  // Máximo de 72: o bcrypt só considera os primeiros 72 bytes da senha e ignora o resto.
  // Aceitar mais daria a falsa impressão de que os caracteres extras protegem a conta.
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @IsString({ message: 'Informe uma senha.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  senha!: string;

  @ApiProperty({ example: '529.982.247-25', description: 'Aceita com ou sem pontuação; é gravado só com os 11 dígitos.' })
  @Transform(({ value }) => somenteDigitos(value))
  @IsCpf({ message: 'Informe um CPF válido.' })
  cpf!: string;

  @ApiProperty({ example: '1995-04-20', description: 'Formato AAAA-MM-DD.' })
  @IsDataPassada({ message: 'Informe uma data de nascimento válida (AAAA-MM-DD).' })
  dataNascimento!: string;

  @ApiPropertyOptional({ example: '(53) 99999-8888' })
  @IsOptional()
  @Transform(({ value }) => somenteDigitos(value))
  @Matches(/^\d{10,11}$/, { message: 'Informe um telefone válido com DDD.' })
  telefone?: string;

  // Os quatro campos abaixo são NN em "doadora" no modelo relacional. São requisitos
  // sanitários para a coleta domiciliar, por isso o banco exige que sejam respondidos.
  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem água encanada.' })
  aguaEncanada!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem rede de esgoto.' })
  redeEsgoto!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem freezer.' })
  possuiFreezer!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a casa tem energia elétrica.' })
  energiaEletrica!: boolean;
}
