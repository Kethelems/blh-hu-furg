import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { UsuarioAutenticado } from '../guards/usuario-autenticado';

/**
 * Entrega ao controller o usuário do token já validado pelo JwtAuthGuard.
 * Ex.: me(@UsuarioAtual() usuario: UsuarioAutenticado)
 *
 * O id vem do token assinado, nunca do corpo ou da URL: é isso que impede uma doadora
 * de pedir dados de outra só trocando um número.
 */
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, context: ExecutionContext): UsuarioAutenticado =>
    context.switchToHttp().getRequest<{ user: UsuarioAutenticado }>().user,
);
