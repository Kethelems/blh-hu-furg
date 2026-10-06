import { SetMetadata } from '@nestjs/common';

/** Perfis do app ("equipe" é a conta do profissional_blh). */
export type Perfil = 'doadora' | 'equipe';

export const ROLES_KEY = 'roles';

/** Restringe a rota a um ou mais perfis (conferido pelo RolesGuard). */
export const Roles = (...perfis: Perfil[]) => SetMetadata(ROLES_KEY, perfis);
