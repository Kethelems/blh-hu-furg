import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Limite de tentativas nas rotas públicas. No login e no primeiro acesso a contagem é por IP e
 * conta, e não só por IP, porque os PCs do hospital usam a mesma rede: contando só pelo IP, um
 * erro de senha bloquearia todo mundo. No cadastro, conta só o IP.
 */
@Injectable()
export class LimiteTentativasGuard extends ThrottlerGuard {
  protected override async getTracker(requisicao: Record<string, any>): Promise<string> {
    const ip: string = requisicao.ip ?? 'ip-desconhecido';
    // Login usa "emailOuCpf"; o primeiro acesso, "cpf".
    const conta = normalizarConta(requisicao.body?.emailOuCpf ?? requisicao.body?.cpf);
    return conta ? `${ip}:${conta}` : ip;
  }
}

/** Normaliza a conta (maiúsculas, espaços, pontuação do CPF) para a contagem. */
function normalizarConta(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !valor.trim()) return undefined;
  const texto = valor.trim().toLowerCase();
  return texto.includes('@') ? texto : texto.replace(/\D/g, '');
}
