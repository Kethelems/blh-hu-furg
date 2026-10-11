import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';
import { textoOpcional } from '../../common/validators/transformacoes';

/** Mensagem do chat. Só espaços conta como vazia: textoOpcional transforma em null. */
export class EnviarMensagemDto {
  @ApiProperty({ example: 'Bom dia! Posso entregar o leite na quarta?', maxLength: 2000 })
  @Transform(textoOpcional)
  @MaxLength(2000, { message: 'A mensagem deve ter no máximo 2000 caracteres.' })
  // Por último: os decorators rodam de baixo para cima e o pipe mostra o primeiro erro.
  @IsString({ message: 'Escreva a mensagem antes de enviar.' })
  conteudo!: string;
}
