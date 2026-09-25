import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Perfil, ROLES_KEY } from '../decorators/roles.decorator';
import { UsuarioAutenticado } from './usuario-autenticado';

/**
 * Guard GLOBAL de perfil. Roda depois do JwtAuthGuard, ou seja, quando chega aqui
 * o usuário já está autenticado (request.user preenchido).
 *
 * - Rota sem @Roles: qualquer usuário autenticado pode acessar.
 * - Rota com @Roles('equipe'): se o perfil do usuário não estiver na lista → 403.
 *
 * É o reforço no backend exigido pelas convenções: esconder botão no app não é controle de acesso.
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
