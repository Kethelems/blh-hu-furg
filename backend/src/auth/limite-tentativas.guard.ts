import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Limite só por IP, somando todas as contas (ver LimiteTentativasGuard). */
export const LIMITE_POR_IP = 'porIp';

/**
 * Limite de tentativas nas rotas públicas, em duas camadas:
 * - "default": por IP e conta. No login e no primeiro acesso a contagem não é só por IP porque os
 *   PCs do hospital usam a mesma rede: contando só pelo IP, um erro de senha bloquearia todo mundo.
 * - "porIp": por IP, somando todas as contas, com um limite maior. Sem ele, alguém poderia testar
 *   uma senha comum em muitas contas diferentes sem nunca ser barrado.
 * No cadastro, as duas contam só o IP.
 */
@Injectable()
export class LimiteTentativasGuard extends ThrottlerGuard {
  protected override async getTracker(requisicao: Record<string, any>): Promise<string> {
    const ip: string = requisicao.ip ?? 'ip-desconhecido';
    // Login usa "emailOuCpf"; o primeiro acesso, "cpf".
    const conta = normalizarConta(requisicao.body?.emailOuCpf ?? requisicao.body?.cpf);
    // "|" separa IP e conta (o IPv6 já usa ":").
    return conta ? `${ip}|${conta}` : ip;
  }

  protected override generateKey(context: ExecutionContext, tracker: string, nome: string): string {
    // No limite por IP, a conta sai da chave: todas as tentativas do mesmo IP somam juntas.
    return super.generateKey(context, nome === LIMITE_POR_IP ? tracker.split('|')[0] : tracker, nome);
  }
}
/** Normaliza a conta (maiúsculas, espaços, pontuação do CPF) para a contagem. */
function normalizarConta(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !valor.trim()) return undefined;
  const texto = valor.trim().toLowerCase();
  return texto.includes('@') ? texto : texto.replace(/\D/g, '');
}
