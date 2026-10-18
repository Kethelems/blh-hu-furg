import { applyDecorators } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Regras de senha do app inteiro (cadastro, primeiro acesso, conta da equipe): de 8 a 72
 * caracteres; 72 porque o bcrypt ignora o que passa disso. No applyDecorators o primeiro validador
 * é o erro mostrado: "informe a senha" vem antes dos limites.
 */
export const Senha = (mensagemSemSenha = 'Informe uma senha.') =>
  applyDecorators(
    IsString({ message: mensagemSemSenha }),
    MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' }),
    MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' }),
  );
