import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';
import { IsDataPassada } from '../../common/validators/data.validator';

/** RF27: doadora cadastrada pela equipe confirma CPF e nascimento e cria a senha. */
export class PrimeiroAcessoDto {
  @ApiProperty({ example: '529.982.247-25' })
  @Transform(({ value }) => somenteDigitos(value))
  @IsCpf({ message: 'Informe um CPF válido.' })
  cpf!: string;

  @ApiProperty({ example: '1995-04-20', description: 'Formato AAAA-MM-DD.' })
  @IsDataPassada({ message: 'Informe uma data de nascimento válida (AAAA-MM-DD).' })
  dataNascimento!: string;

  // Mesmas regras de senha do cadastro.
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @IsString({ message: 'Informe uma senha.' }) // por último: é o erro mostrado quando falta a senha
  senha!: string;
}
