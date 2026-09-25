/**
 * Validação das variáveis de ambiente na subida da API.
 * Se faltar algo essencial, a API nem sobe e a mensagem diz exatamente o que falta,
 * em vez de falhar depois, no meio de uma requisição.
 */
export function validarVariaveisDeAmbiente(config: Record<string, unknown>) {
  const obrigatorias = ['DATABASE_URL', 'JWT_SECRET'];
  const faltando = obrigatorias.filter((nome) => !config[nome]);

  if (faltando.length > 0) {
    throw new Error(
      `Variáveis de ambiente obrigatórias ausentes: ${faltando.join(', ')}. ` +
        'Copie backend/.env.example para backend/.env e preencha os valores.',
    );
  }

  // Quem descobre o segredo consegue fabricar tokens de qualquer usuário, inclusive da equipe.
  // Um segredo curto ou o texto de exemplo do .env.example pode ser adivinhado.
  const segredo = String(config.JWT_SECRET);
  if (segredo.length < 32 || segredo === 'troque-por-um-segredo-longo-e-aleatorio') {
    throw new Error('JWT_SECRET precisa ser um texto aleatório com pelo menos 32 caracteres.');
  }

  return config;
}
