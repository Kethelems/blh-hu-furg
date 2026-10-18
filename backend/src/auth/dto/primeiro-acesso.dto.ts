import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Senha } from '../../common/validators/senha.validator';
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
  @Senha()
  senha!: string;
}
