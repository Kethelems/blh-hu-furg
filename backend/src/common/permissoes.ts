import { ForbiddenException } from '@nestjs/common';
import { UsuarioAutenticado } from './guards/usuario-autenticado';

export const MENSAGEM_SO_PROPRIO_CADASTRO = 'Você só pode acessar o seu próprio cadastro.';

/**
 * A doadora só acessa os próprios dados; a equipe acessa os de qualquer doadora.
 * Vem antes de buscar o id no banco, para a doadora receber 403 em qualquer id que não seja o
 * dela e não conseguir descobrir quais ids existem.
 */
export function garantirAcessoProprio(doadoraId: number, usuario: UsuarioAutenticado): void {
  if (usuario.perfil === 'doadora' && usuario.id !== doadoraId) {
    throw new ForbiddenException(MENSAGEM_SO_PROPRIO_CADASTRO);
  }
}
