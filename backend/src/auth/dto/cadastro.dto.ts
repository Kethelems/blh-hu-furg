import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { FichaDoadoraDto } from '../../doadoras/dto/ficha.dto';

/**
 * Autocadastro da DOADORA pelo app: a mesma ficha que a equipe usa no cadastro presencial
 * (FichaDoadoraDto), mais a senha. Como no protótipo, a ficha inteira (Você, Moradia, Saúde,
 * Bebê) é enviada de uma vez: se a internet cair no meio, não sobra cadastro pela metade.
 *
 * Só identificação e condições de moradia são obrigatórias (campos NN no modelo relacional).
 *
 * Não existe campo "perfil" nem "tipo": este cadastro SEMPRE cria doadora. A conta da equipe
 * é única e compartilhada e não pode ser criada por rota pública (regra "Conta administrativa").
 * Como o ValidationPipe usa forbidNonWhitelisted, quem enviar "tipo", "matricula" ou
 * "statusAptidao" recebe 400.
 */
export class CadastroDto extends FichaDoadoraDto {
  // Máximo de 72: o bcrypt só considera os primeiros 72 bytes da senha e ignora o resto.
  // Aceitar mais daria a falsa impressão de que os caracteres extras protegem a conta.
  @ApiProperty({ example: 'senhaSegura123', minLength: 8, maxLength: 72 })
  @IsString({ message: 'Informe uma senha.' })
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' })
  senha!: string;
}
