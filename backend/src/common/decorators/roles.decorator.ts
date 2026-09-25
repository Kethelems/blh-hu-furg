import { SetMetadata } from '@nestjs/common';

/** Os dois perfis do app. "equipe" = conta do profissional_blh. */
export type Perfil = 'doadora' | 'equipe';

export const ROLES_KEY = 'roles';

/**
 * Restringe a rota a um ou mais perfis. Ex.: @Roles('equipe')
 * Quem confere é o RolesGuard (403 se o perfil não bate).
 */
export const Roles = (...perfis: Perfil[]) => SetMetadata(ROLES_KEY, perfis);
