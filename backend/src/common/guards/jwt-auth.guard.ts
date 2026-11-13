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
 * 403 de cadastro arquivado. Leva o código fixo "CADASTRO_INATIVO", que o app usa para encerrar a
 * sessão; assim o app não depende do texto da mensagem, que pode mudar.
 */
export class CadastroInativoException extends ForbiddenException {
  constructor() {
    super({ message: MENSAGEM_CADASTRO_INATIVO, codigo: 'CADASTRO_INATIVO' });
  }
}

/**
 * Guard global de autenticação. Toda rota sem @Public() exige um JWT válido; com ele, preenche
 * request.user com { id, perfil }. Assim, uma rota nova já nasce protegida.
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
      // Confere assinatura e validade. Fixar HS256 recusa tokens com outro algoritmo, como "none".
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
   * Regra: doadora arquivada não acessa o app. Como o token vale 1 dia, o status é conferido no
   * banco a cada requisição da doadora. A conta da equipe não tem status.
   */
  private async garantirCadastroAtivo(doadoraId: number): Promise<void> {
    const doadora = await this.prisma.doadora.findUnique({
      where: { id: doadoraId },
      select: { statusCadastro: true },
    });

    if (!doadora) throw new UnauthorizedException(MENSAGEM_TOKEN_INVALIDO);
    if (doadora.statusCadastro === 'arquivado') throw new CadastroInativoException();
  }
}

/** Extrai o token de "Bearer <token>". */
function extrairToken(cabecalho: string | undefined): string | undefined {
  const [tipo, token] = cabecalho?.split(' ') ?? [];
  return tipo === 'Bearer' && token ? token : undefined;
}
