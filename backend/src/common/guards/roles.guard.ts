import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Perfil, ROLES_KEY } from '../decorators/roles.decorator';
import { UsuarioAutenticado } from './usuario-autenticado';

/**
 * Guard global de perfil, que roda depois do JwtAuthGuard. Rota com @Roles só aceita os perfis
 * listados (senão, 403). A permissão é sempre conferida aqui, não só escondendo botões no app.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const perfisPermitidos = this.reflector.getAllAndOverride<Perfil[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!perfisPermitidos || perfisPermitidos.length === 0) return true;

    const usuario = context.switchToHttp().getRequest<{ user?: UsuarioAutenticado }>().user;
    if (!usuario || !perfisPermitidos.includes(usuario.perfil)) {
      throw new ForbiddenException('Você não tem permissão para realizar esta ação.');
    }
    return true;
  }
}
