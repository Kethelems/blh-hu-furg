/**
 * Cores do protótipo (docs/blh-prototipo-v3.html), num lugar só.
 * As telas usam estes nomes em vez de repetir o código da cor, então um ajuste de
 * identidade visual é feito aqui e vale para o app inteiro.
 */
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
  campo: 'rgba(255,255,255,0.7)', // fundo dos campos (levemente transparente, como no protótipo)
  cartao: 'rgba(255,255,255,0.72)',
  // Cores de apoio do BLH (avisos, ícones e selos)
  azul: '#bddae6',
  lilas: '#d2c8e8',
  menta: '#cde5d4',
  mentaTexto: '#1d4a35',
  erroFundo: '#fbe4e6',
} as const;

export const raio = { grande: 26, medio: 20, pequeno: 16 } as const;

/**
 * Selos de status, nas cores do protótipo (.b-mint, .b-cream, .b-lilac, .b-rose).
 * O selo sempre tem TEXTO, além da cor: a informação não depende só da cor (acessibilidade).
 */
export const selos = {
  menta: { fundo: 'rgba(205,229,212,0.7)', texto: '#1d4a35' },
  creme: { fundo: '#f4e6ca', texto: '#7a6a58' },
  lilas: { fundo: 'rgba(210,200,232,0.6)', texto: '#5d5041' },
  rosa: { fundo: 'rgba(239,192,197,0.6)', texto: '#8a3547' },
} as const;
export type CorSelo = keyof typeof selos;
