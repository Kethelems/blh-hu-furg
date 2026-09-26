import { ForbiddenException } from '@nestjs/common';
import { UsuarioAutenticado } from './guards/usuario-autenticado';

export const MENSAGEM_SO_PROPRIO_CADASTRO = 'Você só pode acessar o seu próprio cadastro.';

/**
 * Doadora só acessa dados dela mesma; a equipe acessa de qualquer doadora.
 * Usado por todo módulo com rota do tipo /doadoras/:id/... (cadastro, saúde, bebês, documentos).
 *
 * Deve vir ANTES de consultar se o id existe: assim a doadora recebe 403 para qualquer id que
 * não seja o dela, e não consegue descobrir quais ids existem comparando 403 com 404.
 */
export function garantirAcessoProprio(doadoraId: number, usuario: UsuarioAutenticado): void {
  if (usuario.perfil === 'doadora' && usuario.id !== doadoraId) {
    throw new ForbiddenException(MENSAGEM_SO_PROPRIO_CADASTRO);
  }
}
