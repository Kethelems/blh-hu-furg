import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Login por e-mail ou CPF. Só confere que os campos vieram: formato errado também cai no 401
 * genérico, para não dar pistas a quem tenta adivinhar a senha.
 */
export class LoginDto {
  @ApiProperty({ example: 'maria@email.com', description: 'E-mail ou CPF (com ou sem pontuação).' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Informe seu e-mail ou CPF.' })
  @IsNotEmpty({ message: 'Informe seu e-mail ou CPF.' })
  @MaxLength(160, { message: 'Informe seu e-mail ou CPF.' })
  emailOuCpf!: string;

  @ApiProperty({ example: 'senhaSegura123' })
  @IsString({ message: 'Informe sua senha.' })
  @IsNotEmpty({ message: 'Informe sua senha.' })
  senha!: string;
}
