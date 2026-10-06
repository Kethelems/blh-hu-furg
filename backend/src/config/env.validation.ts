/** Valida as variáveis de ambiente: se faltar algo essencial, a API não sobe. */
export function validarVariaveisDeAmbiente(config: Record<string, unknown>) {
  const obrigatorias = ['DATABASE_URL', 'JWT_SECRET'];
  const faltando = obrigatorias.filter((nome) => !config[nome]);

  if (faltando.length > 0) {
    throw new Error(
      `Variáveis de ambiente obrigatórias ausentes: ${faltando.join(', ')}. ` +
        'Copie backend/.env.example para backend/.env e preencha os valores.',
    );
  }

  // Com o segredo é possível gerar tokens de qualquer usuário, então ele não pode ser curto.
  const segredo = String(config.JWT_SECRET);
  if (segredo.length < 32 || segredo === 'troque-por-um-segredo-longo-e-aleatorio') {
    throw new Error('JWT_SECRET precisa ser um texto aleatório com pelo menos 32 caracteres.');
  }

  return config;
}
