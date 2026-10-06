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
  // Ajustes de acessibilidade (WCAG 2.1), com contraste calculado sobre o fundo creme:
  bordaCampo: '#948574', // contorno de campos e chips: 3,3:1 (mínimo 3:1 para componentes)
  foco: '#8a3547', // borda do campo em que a pessoa está digitando: 7,2:1
  erro: '#b3261e', // erro e ações destrutivas, separado do vinho das ações principais: 6:1
  rosaClaro: '#f6d6da', // início do degradê do cartão de destaque (texto escuro legível por cima)
} as const;

export const raio = { grande: 26, medio: 20, pequeno: 16 } as const;

/**
 * Cores de SITUAÇÃO, pelo significado (padrão visual que a pessoa reconhece sem ler):
 * verde = deu certo/liberado · âmbar = aguardando/precisa de atenção · vermelho = problema/bloqueado
 * azul = marcado/em andamento · cinza = inativo/encerrado · neutro = sem significado de situação.
 * O rosa e o vinho ficam só para a MARCA (botões, destaque), para o vermelho significar problema.
 * Tons pastel do protótipo, com texto escuro do mesmo tom: contraste de 6,5:1 a 8,1:1 (mínimo 4,5:1).
 * O selo sempre tem TEXTO, além da cor: a informação não depende só da cor (daltonismo).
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
