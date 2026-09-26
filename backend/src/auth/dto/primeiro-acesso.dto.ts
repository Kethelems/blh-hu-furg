import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';
import { IsDataPassada } from '../../common/validators/data.validator';

/**
 * Primeiro acesso (RF27): a doadora já cadastrada (ex.: pela equipe, presencialmente) que nunca
 * entrou no app confirma CPF + data de nascimento e cria a própria senha, sem repetir o cadastro.
 */
export class PrimeiroAcessoDto {
  @ApiProperty({ example: '529.982.247-25' })
  @Transform(({ value }) => somenteDigitos(value))
  @IsCpf({ message: 'Informe um CPF válido.' })
  cpf!: string;

  @ApiProperty({ example: '1995-04-20', description: 'Formato AAAA-MM-DD.' })
  @IsDataPassada({ message: 'Informe uma data de nascimento válida (AAAA-MM-DD).' })
  dataNascimento!: string;

  // Mesmas regras de senha do cadastro (máximo de 72: limite do bcrypt).
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @IsString({ message: 'Informe uma senha.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  senha!: string;
}
