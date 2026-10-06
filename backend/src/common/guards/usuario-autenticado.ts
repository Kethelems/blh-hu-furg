import { Perfil } from '../decorators/roles.decorator';

/** Usuário que o JwtAuthGuard coloca em request.user depois de validar o token. */
export interface UsuarioAutenticado {
  id: number;
  perfil: Perfil;
}

/** Conteúdo do JWT. "sub" é o nome padrão para o id do usuário; "iat" e "exp" a biblioteca adiciona. */
export interface PayloadJwt {
  sub: number;
  perfil: Perfil;
}
