import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UsuarioAutenticado } from './guards/usuario-autenticado';

export const MENSAGEM_SO_PROPRIO_CADASTRO = 'Você só pode acessar o seu próprio cadastro.';

/**
 * A doadora só acessa os próprios dados; a equipe acessa os de qualquer doadora.
 * Nas rotas "/doadoras/:id" vem antes de buscar no banco, para a doadora receber 403 em qualquer
 * id que não seja o dela e não descobrir quais ids existem. Em documento e coleta, a dona só é
 * conhecida depois de buscar o registro; aí a função recebe a dona e uma mensagem própria.
 */
export function garantirAcessoProprio(doadoraId: number, usuario: UsuarioAutenticado, mensagem = MENSAGEM_SO_PROPRIO_CADASTRO): void {
  if (usuario.perfil === 'doadora' && usuario.id !== doadoraId) {
    throw new ForbiddenException(mensagem);
  }
}

/** 404 se a doadora não existe. Usado pelas rotas "/doadoras/:id/..." de vários módulos. */
export async function garantirDoadoraExiste(prisma: PrismaService, id: number): Promise<void> {
  const doadora = await prisma.doadora.findUnique({ where: { id }, select: { id: true } });
  if (!doadora) throw new NotFoundException('Doadora não encontrada.');
}
