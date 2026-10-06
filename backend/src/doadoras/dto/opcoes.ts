/**
 * Opções fechadas da ficha, validadas com a equipe do BLH. No banco são texto; validar contra a
 * lista evita valores diferentes para a mesma opção ("Parda", "parda").
 */
export const CORES_RACA = ['Branca', 'Preta', 'Parda', 'Amarela', 'Indígena'] as const;
export const ESTADOS_CIVIS = ['Solteira', 'Casada/União estável', 'Divorciada', 'Viúva'] as const;
export const ESCOLARIDADES = ['Fundamental', 'Médio', 'Superior', 'Pós-graduação'] as const;
export const RENDAS_FAMILIARES = [
  'Até 1 salário mínimo',
  'De 1 a 3 salários mínimos',
  'Mais de 3 salários mínimos',
  'Não sabe / não quer informar',
] as const;
