import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerRequest } from '@nestjs/throttler';

/** Limite só por IP, somando todas as contas (ver LimiteTentativasGuard). */
export const LIMITE_POR_IP = 'porIp';
/** Limite só pela conta (e-mail ou CPF), sem o IP (ver LimiteTentativasGuard). */
export const LIMITE_POR_CONTA = 'porConta';

/**
 * Limite de tentativas nas rotas públicas, em duas camadas:
 * - "default": por IP e conta. No login e no primeiro acesso a contagem não é só por IP porque os
 *   PCs do hospital usam a mesma rede: contando só pelo IP, um erro de senha bloquearia todo mundo.
 * - "porIp": por IP, somando todas as contas, com um limite maior. Sem ele, alguém poderia testar
 *   uma senha comum em muitas contas diferentes sem nunca ser barrado.
 * - "porConta": só pela conta, sem o IP (auditoria, 2026-11-23). No Render, o IP vem de um
 *   cabeçalho que quem faz a requisição consegue forjar; trocando-o a cada tentativa, as duas
 *   camadas acima não barram ninguém. Esta não depende do IP. Efeito colateral aceito: quem errar
 *   de propósito a senha de uma conta a deixa bloqueada por um tempo, sem acesso a ela.
 * No cadastro, as camadas contam o IP e o CPF informado. No login com Google não há conta no
 * corpo, e a "porConta" não se aplica.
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
    if (nome === LIMITE_POR_IP) return super.generateKey(context, tracker.split('|')[0], nome);
    // No limite por conta, sai o IP: trocar de IP (ou forjá-lo) não zera a contagem.
    if (nome === LIMITE_POR_CONTA) return super.generateKey(context, `conta|${tracker.split('|')[1]}`, nome);
    return super.generateKey(context, tracker, nome);
  }

  protected override async handleRequest(requisicao: ThrottlerRequest): Promise<boolean> {
    // Rota sem conta no corpo (login com Google): o limite por conta não se aplica.
    if (requisicao.throttler.name === LIMITE_POR_CONTA) {
      const corpo = requisicao.context.switchToHttp().getRequest().body;
      if (!normalizarConta(corpo?.emailOuCpf ?? corpo?.cpf)) return true;
    }
    return super.handleRequest(requisicao);
  }
}
/** Normaliza a conta (maiúsculas, espaços, pontuação do CPF) para a contagem. */
function normalizarConta(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !valor.trim()) return undefined;
  const texto = valor.trim().toLowerCase();
  return texto.includes('@') ? texto : texto.replace(/\D/g, '');
}
