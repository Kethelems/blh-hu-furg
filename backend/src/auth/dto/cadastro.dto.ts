import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { FichaDoadoraDto } from '../../doadoras/dto/ficha.dto';

/**
 * Autocadastro da doadora: a mesma ficha do cadastro pela equipe, mais a senha, enviada de uma vez.
 * Não há campo de perfil: esta rota sempre cria doadora (a conta da equipe não é criada por rota pública).
 */
export class CadastroDto extends FichaDoadoraDto {
  // Máximo de 72 porque o bcrypt ignora o que passa de 72 bytes.
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @IsString({ message: 'Informe uma senha.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  senha!: string;
}
