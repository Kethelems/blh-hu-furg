import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';
import { Senha } from '../../common/validators/senha.validator';
import { IsCpf, somenteDigitos } from '../../common/validators/cpf.validator';

/**
 * RF27: a doadora cria ou redefine a senha com o CPF e o código de acesso de uso único que a equipe
 * gerou para ela (decisão da autora em 2026-11-24; antes, era a data de nascimento).
 */
export class PrimeiroAcessoDto {
  @ApiProperty({ example: '529.982.247-25' })
  @Transform(({ value }) => somenteDigitos(value))
  @IsCpf({ message: 'Informe um CPF válido.' })
  cpf!: string;

  @ApiProperty({ example: '483920', description: 'Código de 6 números gerado pela equipe do BLH.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/\s/g, '') : value))
  @Matches(/^\d{6}$/, { message: 'Informe o código de 6 números que a equipe do BLH passou para você.' })
  codigo!: string;

  // Mesmas regras de senha do cadastro.
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @Senha()
  senha!: string;
}
