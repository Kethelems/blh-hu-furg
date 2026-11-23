/**
 * Maior valor de uma coluna "Int" do PostgreSQL (int4). Acima dele o banco recusa o número e a
 * API responderia 500; os ids das URLs e os inteiros dos DTOs são conferidos antes (400).
 */
export const MAIOR_INTEIRO_DO_BANCO = 2_147_483_647;
