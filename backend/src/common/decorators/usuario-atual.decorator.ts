import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { UsuarioAutenticado } from '../guards/usuario-autenticado';

/**
 * Usuário do token validado. O id vem do token assinado, e não do corpo ou da URL, para uma
 * doadora não conseguir acessar dados de outra trocando um número.
 */
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, context: ExecutionContext): UsuarioAutenticado =>
    context.switchToHttp().getRequest<{ user: UsuarioAutenticado }>().user,
);
