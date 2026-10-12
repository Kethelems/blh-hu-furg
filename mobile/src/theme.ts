/** Cores do protótipo, num lugar só para valerem no app inteiro. */
export const cores = {
  creme: '#f9f5e9',
  cremeEscuro: '#f4e6ca',
  rosa: '#efc0c5',
  rosaMedio: '#d691a0',
  rosaForte: '#8a3547', // botão principal
  tinta: '#5d5041', // texto
  tintaSuave: '#7a6a58', // texto secundário
  borda: 'rgba(93,80,65,0.12)',
  branco: '#ffffff',
  campo: 'rgba(255,255,255,0.7)', // fundo dos campos
  cartao: 'rgba(255,255,255,0.72)',
  // Cores de apoio
  azul: '#bddae6',
  lilas: '#d2c8e8',
  menta: '#cde5d4',
  mentaTexto: '#1d4a35',
  erroFundo: '#fbe4e6',
  // Acessibilidade (WCAG 2.1), contraste sobre o fundo creme:
  bordaCampo: '#948574', // contorno de campos: 3,3:1 (mínimo 3:1)
  // Campo em foco: marrom do texto (~7:1). Não usa vinho porque parecia o vermelho de erro.
  foco: '#5d5041',
  erro: '#b3261e', // erros e ações destrutivas: 6:1
  rosaClaro: '#f6d6da',
} as const;

export const raio = { grande: 26, medio: 20, pequeno: 16 } as const;

/**
 * Cores de situação pelo significado: verde (liberado), âmbar (aguardando), vermelho (problema),
 * azul (agendado), cinza (inativo) e neutro. Rosa e vinho ficam só para a marca.
 * Contraste do texto de 6,5:1 a 8,1:1, e o selo sempre tem texto além da cor.
 */
export const selos = {
  verde: { fundo: '#d8ecdd', texto: '#1d4a35' },
  ambar: { fundo: '#f7e2b3', texto: '#6b4708' },
  vermelho: { fundo: '#f6d5d2', texto: '#8c1d18' },
  azul: { fundo: '#d4e6ef', texto: '#1f4a61' },
  cinza: { fundo: '#e7e2d9', texto: '#544a3e' },
  neutro: { fundo: '#e4dcf0', texto: '#4a3f5e' },
} as const;
export type CorSelo = keyof typeof selos;
