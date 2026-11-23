import helmet from 'helmet';

/**
 * Cabeçalhos HTTP de segurança (Helmet), aplicados a todas as rotas no main.ts. Pedem ao navegador,
 * por exemplo, que não abra a API dentro de outro site (clickjacking), que não "adivinhe" o tipo
 * de um arquivo e que só use HTTPS.
 *
 * Dois ajustes, porque esta é uma API JSON usada pelo app e pelo site da equipe:
 * - sem Content-Security-Policy: a API não serve páginas, e a política padrão bloquearia o
 *   Swagger (/docs), que usa scripts próprios;
 * - Cross-Origin-Resource-Policy "cross-origin": o site da equipe fica em outro endereço e precisa
 *   abrir os documentos/exames (o acesso continua exigindo o token).
 */
export function cabecalhosDeSeguranca() {
  return helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
}
