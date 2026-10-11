import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { FichaDoadoraDto } from '../../doadoras/dto/ficha.dto';

/**
 * Autocadastro da doadora: a mesma ficha do cadastro pela equipe, mais a senha, enviada de uma vez.
 * Com conta Google (RF27), vai o token do Google no lugar da senha e a conta fica sem senha.
 * Não há campo de perfil: esta rota sempre cria doadora (a conta da equipe não é criada por rota pública).
 */
export class CadastroDto extends FichaDoadoraDto {
  // Máximo de 72 porque o bcrypt ignora o que passa de 72 bytes.
  @ApiPropertyOptional({ example: 'senhaSegura123', minLength: 8, maxLength: 72, description: 'Obrigatória quando não há googleIdToken.' })
  @ValidateIf((dto: CadastroDto) => !dto.googleIdToken || dto.senha !== undefined)
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  // Por último: os decorators rodam de baixo para cima e o pipe mostra o primeiro erro.
  @IsString({ message: 'Informe uma senha.' })
  senha?: string;

  @ApiPropertyOptional({ description: 'Token do Google (RF27). O e-mail do cadastro precisa ser o da conta Google.' })
  @IsOptional()
  @IsString({ message: 'Token do Google inválido.' })
  @MaxLength(4096, { message: 'Token do Google inválido.' })
  googleIdToken?: string;
}
