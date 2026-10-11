import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Token que o app recebe do Google ao escolher a conta (RF27). */
export class GoogleDto {
  @ApiProperty({ description: 'ID token devolvido pelo login do Google no app.' })
  @MaxLength(4096, { message: 'Token do Google inválido.' })
  @IsNotEmpty({ message: 'Token do Google ausente. Tente entrar de novo.' })
  @IsString({ message: 'Token do Google ausente. Tente entrar de novo.' })
  idToken!: string;
}
