import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export const MENSAGEM_GOOGLE_INVALIDO = 'Não foi possível confirmar sua conta Google. Tente entrar de novo.';

export interface ContaGoogle {
  /** Id fixo da conta no Google: não muda mesmo que a pessoa troque o e-mail. */
  sub: string;
  email: string;
  nome: string;
}

/**
 * Confere o "ID token" que o app recebe do Google (RF27). O backend não confia no e-mail enviado
 * pelo app: confirma com o Google a assinatura do token, a validade e se ele foi emitido para o
 * nosso app (audience = Client ID). Sem isso, qualquer um entraria na conta de outra pessoa.
 */
@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);
  private readonly clientId: string | undefined;
  private readonly cliente = new OAuth2Client();

  constructor(config: ConfigService) {
    this.clientId = config.get<string>('GOOGLE_CLIENT_ID');
  }

  async verificar(idToken: string): Promise<ContaGoogle> {
    if (!this.clientId) {
      throw new ServiceUnavailableException('O login com Google não está disponível no momento. Entre com e-mail ou CPF e senha.');
    }

    let dados;
    try {
      const ticket = await this.cliente.verifyIdToken({ idToken, audience: this.clientId });
      dados = ticket.getPayload();
    } catch (erro) {
      // Token vencido, adulterado ou de outro app. Sem o token no log (ele dá acesso à conta).
      this.logger.warn(`Token do Google recusado: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`);
      throw new UnauthorizedException(MENSAGEM_GOOGLE_INVALIDO);
    }

    // Só e-mail confirmado pelo Google: é ele que liga a conta Google ao cadastro do BLH.
    if (!dados?.sub || !dados.email || !dados.email_verified) {
      throw new UnauthorizedException(MENSAGEM_GOOGLE_INVALIDO);
    }
    return { sub: dados.sub, email: dados.email.toLowerCase(), nome: dados.name ?? '' };
  }
}
