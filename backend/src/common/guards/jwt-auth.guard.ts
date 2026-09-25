import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PayloadJwt, UsuarioAutenticado } from './usuario-autenticado';

const MENSAGEM_SEM_TOKEN = 'Você precisa entrar na sua conta para continuar.';
const MENSAGEM_TOKEN_INVALIDO = 'Sua sessão expirou. Entre novamente.';

/**
 * Guard GLOBAL de autenticação: roda antes de toda rota.
 *
 * - Rota com @Public(): passa direto.
 * - Qualquer outra: exige "Authorization: Bearer <token>" com um JWT assinado pelo nosso
 *   JWT_SECRET e ainda não expirado. Se estiver tudo certo, preenche request.user com
 *   { id, perfil } para o RolesGuard e os controllers. Senão, 401.
 *
 * Continua "falhando fechado": uma rota nova sem @Public() já nasce exigindo login.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ehPublica = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (ehPublica) return true;

    const requisicao = context.switchToHttp().getRequest<Request & { user?: UsuarioAutenticado }>();
    const token = extrairToken(requisicao.headers.authorization);
    if (!token) throw new UnauthorizedException(MENSAGEM_SEM_TOKEN);

    let payload: PayloadJwt;
    try {
      // verifyAsync confere a assinatura (o token não foi alterado) e o "exp" (não expirou).
      // algorithms: ['HS256'] recusa tokens com outro algoritmo, inclusive "none" (sem assinatura).
      payload = await this.jwt.verifyAsync<PayloadJwt>(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException(MENSAGEM_TOKEN_INVALIDO);
    }

    if (typeof payload.sub !== 'number' || (payload.perfil !== 'doadora' && payload.perfil !== 'equipe')) {
      throw new UnauthorizedException(MENSAGEM_TOKEN_INVALIDO);
    }

    requisicao.user = { id: payload.sub, perfil: payload.perfil };
    return true;
  }
}

/** "Bearer eyJhbGci..." → "eyJhbGci...". Qualquer outro formato → undefined. */
function extrairToken(cabecalho: string | undefined): string | undefined {
  const [tipo, token] = cabecalho?.split(' ') ?? [];
  return tipo === 'Bearer' && token ? token : undefined;
}
