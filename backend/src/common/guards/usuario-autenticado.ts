import { Perfil } from '../decorators/roles.decorator';

/**
 * Dados do usuário que o JwtAuthGuard coloca em request.user depois de validar o token.
 * Os guards e controllers leem daqui (nos controllers, via @UsuarioAtual()).
 */
export interface UsuarioAutenticado {
  id: number;
  perfil: Perfil;
}

/**
 * Conteúdo gravado dentro do JWT. "sub" (subject = "de quem é o token") é o nome padrão
 * da especificação JWT para o identificador do usuário. "iat" e "exp" (emissão e expiração)
 * são adicionados automaticamente pela biblioteca.
 */
export interface PayloadJwt {
  sub: number;
  perfil: Perfil;
}
