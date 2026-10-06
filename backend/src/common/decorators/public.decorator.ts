import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Rota pública (sem token): só login, cadastro, primeiro acesso e health-check. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
