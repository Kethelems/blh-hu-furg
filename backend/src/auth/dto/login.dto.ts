import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Login por e-mail OU CPF (tela "Entrar" do protótipo: campo "E-mail ou CPF").
 *
 * Aqui só se confere que os campos vieram preenchidos. Não se valida formato de e-mail/CPF
 * nem tamanho mínimo de senha: se o dado estiver errado, a resposta é o mesmo 401 genérico
 * do Service. Um 400 do tipo "a senha deve ter 8 caracteres" daria pistas a quem tenta adivinhar.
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
