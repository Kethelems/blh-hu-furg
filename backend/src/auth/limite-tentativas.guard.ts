import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Limite de tentativas nas rotas públicas de autenticação (contra adivinhação de senha).
 *
 * O ThrottlerGuard padrão conta as tentativas só pelo IP. Aqui, no login, a contagem é por
 * IP + conta tentada (e-mail/CPF). Motivo: a conta da equipe é única e compartilhada, e a
 * equipe provavelmente usa a mesma rede do hospital (mesmo IP). Contando só por IP, uma pessoa
 * errando a senha bloquearia todo mundo naquela rede. Assim, bloqueia só quem insiste na mesma conta.
 *
 * No cadastro não há conta ainda, então a contagem é só pelo IP.
 */
@Injectable()
export class LimiteTentativasGuard extends ThrottlerGuard {
  protected override async getTracker(requisicao: Record<string, any>): Promise<string> {
    const ip: string = requisicao.ip ?? 'ip-desconhecido';
    // Login usa "emailOuCpf"; o primeiro acesso usa "cpf". Os dois identificam a conta tentada.
    const conta = normalizarConta(requisicao.body?.emailOuCpf ?? requisicao.body?.cpf);
    return conta ? `${ip}:${conta}` : ip;
  }
}

/** "Maria@Email.com " e "maria@email.com" contam como a mesma conta; CPF com ou sem pontuação também. */
function normalizarConta(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !valor.trim()) return undefined;
  const texto = valor.trim().toLowerCase();
  return texto.includes('@') ? texto : texto.replace(/\D/g, '');
}
