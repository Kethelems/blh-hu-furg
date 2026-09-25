import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { UsuarioAutenticado } from './usuario-autenticado';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres';
const jwt = new JwtService({ secret: SEGREDO, signOptions: { algorithm: 'HS256', expiresIn: '1h' } });

// Prisma simulado: por padrão, a doadora do token existe e está com cadastro ativo.
const prisma = { doadora: { findUnique: jest.fn() } };
beforeEach(() => prisma.doadora.findUnique.mockReset().mockResolvedValue({ statusCadastro: 'ativo' }));

function novoGuard(reflector: Reflector) {
  return new JwtAuthGuard(reflector, jwt, prisma as unknown as PrismaService);
}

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
    await expect(novoGuard(reflector).canActivate(ctx)).resolves.toBe(true);
  });

  it('401 quando não há token', async () => {
    const { ctx, reflector } = contexto({}, { headers: {} });
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 quando o cabeçalho não é "Bearer <token>"', async () => {
    const token = await jwt.signAsync({ sub: 1, perfil: 'doadora' });
    const { ctx, reflector } = contexto({}, { headers: { authorization: token } });
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('aceita token válido e preenche request.user com id e perfil', async () => {
    const requisicao = comToken(await jwt.signAsync({ sub: 7, perfil: 'equipe' }));
    const { ctx, reflector } = contexto({}, requisicao);

    await expect(novoGuard(reflector).canActivate(ctx)).resolves.toBe(true);
    expect(requisicao.user).toEqual({ id: 7, perfil: 'equipe' });
  });

  it('401 para token assinado com outro segredo (token falsificado)', async () => {
    const falso = new JwtService({ secret: 'outro-segredo-qualquer-com-32-caracteres' });
    const { ctx, reflector } = contexto({}, comToken(await falso.signAsync({ sub: 1, perfil: 'equipe' })));
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token expirado', async () => {
    const semExpiracaoPadrao = new JwtService({ secret: SEGREDO });
    const expirado = await semExpiracaoPadrao.signAsync({ sub: 1, perfil: 'doadora', exp: Math.floor(Date.now() / 1000) - 60 });
    const { ctx, reflector } = contexto({}, comToken(expirado));
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token com algoritmo "none" (sem assinatura)', async () => {
    const base64 = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const semAssinatura = `${base64({ alg: 'none', typ: 'JWT' })}.${base64({ sub: 1, perfil: 'equipe' })}.`;
    const { ctx, reflector } = contexto({}, comToken(semAssinatura));
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('401 para token válido com perfil desconhecido', async () => {
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 1, perfil: 'admin' })));
    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});

describe('JwtAuthGuard: doadora com cadastro arquivado (RN)', () => {
  it('403 para doadora arquivada, mesmo com token válido (sessão aberta antes do arquivamento)', async () => {
    prisma.doadora.findUnique.mockResolvedValue({ statusCadastro: 'arquivado' });
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 2, perfil: 'doadora' })));

    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('401 quando a doadora do token não existe mais', async () => {
    prisma.doadora.findUnique.mockResolvedValue(null);
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 2, perfil: 'doadora' })));

    await expect(novoGuard(reflector).canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('libera doadora ativa', async () => {
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 2, perfil: 'doadora' })));

    await expect(novoGuard(reflector).canActivate(ctx)).resolves.toBe(true);
    expect(prisma.doadora.findUnique).toHaveBeenCalledWith({ where: { id: 2 }, select: { statusCadastro: true } });
  });

  it('equipe não consulta status (a conta da equipe não tem coluna de status)', async () => {
    const { ctx, reflector } = contexto({}, comToken(await jwt.signAsync({ sub: 1, perfil: 'equipe' })));

    await expect(novoGuard(reflector).canActivate(ctx)).resolves.toBe(true);
    expect(prisma.doadora.findUnique).not.toHaveBeenCalled();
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
