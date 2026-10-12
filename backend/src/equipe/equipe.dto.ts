import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { textoOpcional } from '../common/validators/transformacoes';

/** UC22: nova conta de administrador do BLH (backup ou transição na equipe). */
export class CriarAdministradorDto {
  @ApiProperty({ example: 'Enf. Ana Lima' })
  @Transform(textoOpcional)
  @MaxLength(150, { message: 'O nome deve ter no máximo 150 caracteres.' })
  @MinLength(3, { message: 'Informe o nome completo.' })
  @IsString({ message: 'Informe o nome.' })
  nome!: string;

  @ApiProperty({ example: 'ana.lima@furg.br' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @MaxLength(160, { message: 'O e-mail deve ter no máximo 160 caracteres.' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email!: string;

  // Mesmas regras de senha do resto do app (72: limite do bcrypt).
  @ApiProperty({ example: 'senhaInicial123', minLength: 8, maxLength: 72 })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @IsString({ message: 'Informe uma senha inicial.' })
  senha!: string;

  @ApiPropertyOptional({ example: 'Enfermeira' })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(50, { message: 'O cargo deve ter no máximo 50 caracteres.' })
  @IsString({ message: 'Cargo inválido.' })
  cargo?: string | null;

  @ApiPropertyOptional({ example: '12345' })
  @IsOptional()
  @Transform(textoOpcional)
  @MaxLength(20, { message: 'A matrícula deve ter no máximo 20 caracteres.' })
  @IsString({ message: 'Matrícula inválida.' })
  matricula?: string | null;
}
