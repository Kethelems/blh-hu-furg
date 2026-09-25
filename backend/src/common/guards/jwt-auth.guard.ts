import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PayloadJwt, UsuarioAutenticado } from './usuario-autenticado';

const MENSAGEM_SEM_TOKEN = 'Você precisa entrar na sua conta para continuar.';
const MENSAGEM_TOKEN_INVALIDO = 'Sua sessão expirou. Entre novamente.';
export const MENSAGEM_CADASTRO_INATIVO =
  'Seu cadastro está inativo. Para voltar a doar, entre em contato com a equipe do BLH.';

/**
 * Guard GLOBAL de autenticação: roda antes de toda rota.
 *
 * - Rota com @Public(): passa direto.
 * - Qualquer outra: exige "Authorization: Bearer <token>" com um JWT assinado pelo nosso
 *   JWT_SECRET e ainda não expirado. Se estiver tudo certo, preenche request.user com
 *   { id, perfil } para o RolesGuard e os controllers. Senão, 401.
 * - Doadora com cadastro arquivado: 403, mesmo com token válido (ver garantirCadastroAtivo).
 *
 * Continua "falhando fechado": uma rota nova sem @Public() já nasce exigindo login.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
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

    if (payload.perfil === 'doadora') {
      await this.garantirCadastroAtivo(payload.sub);
    }

    requisicao.user = { id: payload.sub, perfil: payload.perfil };
    return true;
  }

  /**
   * RN: doadora arquivada não acessa o app. O token sozinho não basta: ele vale por 1 dia, e se
   * a equipe arquivar o cadastro nesse meio-tempo, o token continuaria aceito. Por isso o status
   * é conferido no banco a cada requisição de doadora (consulta por chave primária, rápida).
   *
   * A equipe não passa por aqui: a conta dela não tem status (sem coluna "ativo", por regra).
   */
  private async garantirCadastroAtivo(doadoraId: number): Promise<void> {
    const doadora = await this.prisma.doadora.findUnique({
      where: { id: doadoraId },
      select: { statusCadastro: true },
    });

    if (!doadora) throw new UnauthorizedException(MENSAGEM_TOKEN_INVALIDO);
    if (doadora.statusCadastro === 'arquivado') throw new ForbiddenException(MENSAGEM_CADASTRO_INATIVO);
  }
}

/** "Bearer eyJhbGci..." → "eyJhbGci...". Qualquer outro formato → undefined. */
function extrairToken(cabecalho: string | undefined): string | undefined {
  const [tipo, token] = cabecalho?.split(' ') ?? [];
  return tipo === 'Bearer' && token ? token : undefined;
}
