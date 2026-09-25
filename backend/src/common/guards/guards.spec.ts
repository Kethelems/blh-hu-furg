import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { UsuarioAutenticado } from './usuario-autenticado';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres';
const jwt = new JwtService({ secret: SEGREDO, signOptions: { algorithm: 'HS256', expiresIn: '1h' } });

function contexto(metadados: Record<string, unknown>, requisicao: Record<string, unknown> = {}) {
  const reflector = { getAllAndOverride: (chave: string) => metadados[chave] } as unknown as Reflector;
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => requisicao }),
  } as unknown as ExecutionContext;
  return { ctx, reflector };
}

function comToken(token: string) {
  return { headers: { authorization: `Bearer ${token}` } } as { headers: object; user?: UsuarioAutenticado };
}

describe('JwtAuthGuard', () => {
  it('libera rota marcada com @Public() sem token', async () => {
    const { ctx, reflector } = contexto({ [IS_PUBLIC_KEY]: true });
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).resolves.toBe(true);
  });

  it('401 quando não há token', async () => {
    const { ctx, reflector } = contexto({}, { headers: {} });
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 quando o cabeçalho não é "Bearer <token>"', async () => {
    const token = await jwt.signAsync({ sub: 1, perfil: 'doadora' });
    const { ctx, reflector } = contexto({}, { headers: { authorization: token } });
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('aceita token válido e preenche request.user com id e perfil', async () => {
    const requisicao = comToken(await jwt.signAsync({ sub: 7, perfil: 'equipe' }));
    const { ctx, reflector } = contexto({}, requisicao);

    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).resolves.toBe(true);
    expect(requisicao.user).toEqual({ id: 7, perfil: 'equipe' });
  });

  it('401 para token assinado com outro segredo (token falsificado)', async () => {
    const falso = new JwtService({ secret: 'outro-segredo-qualquer-com-32-caracteres' });
    const { ctx, reflector } = contexto({}, comToken(await falso.signAsync({ sub: 1, perfil: 'equipe' })));
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token expirado', async () => {
    const semExpiracaoPadrao = new JwtService({ secret: SEGREDO });
    const expirado = await semExpiracaoPadrao.signAsync({ sub: 1, perfil: 'doadora', exp: Math.floor(Date.now() / 1000) - 60 });
    const { ctx, reflector } = contexto({}, comToken(expirado));
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token com algoritmo "none" (sem assinatura)', async () => {
    const base64 = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const semAssinatura = `${base64({ alg: 'none', typ: 'JWT' })}.${base64({ sub: 1, perfil: 'equipe' })}.`;
    const { ctx, reflector } = contexto({}, comToken(semAssinatura));
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token válido com perfil desconhecido', async () => {
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 1, perfil: 'admin' })));
    await expect(new JwtAuthGuard(reflector, jwt).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});

describe('RolesGuard', () => {
  it('libera rota sem @Roles', () => {
    const { ctx, reflector } = contexto({}, { user: { id: 1, perfil: 'doadora' } });
    expect(new RolesGuard(reflector).canActivate(ctx)).toBe(true);
  });

  it('libera quando o perfil está na lista', () => {
    const { ctx, reflector } = contexto({ [ROLES_KEY]: ['equipe'] }, { user: { id: 1, perfil: 'equipe' } });
    expect(new RolesGuard(reflector).canActivate(ctx)).toBe(true);
  });

  it('403 quando a doadora tenta rota exclusiva da equipe', () => {
    const { ctx, reflector } = contexto({ [ROLES_KEY]: ['equipe'] }, { user: { id: 1, perfil: 'doadora' } });
    expect(() => new RolesGuard(reflector).canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('403 quando a equipe tenta rota exclusiva da doadora', () => {
    const { ctx, reflector } = contexto({ [ROLES_KEY]: ['doadora'] }, { user: { id: 1, perfil: 'equipe' } });
    expect(() => new RolesGuard(reflector).canActivate(ctx)).toThrow(ForbiddenException);
  });
});
