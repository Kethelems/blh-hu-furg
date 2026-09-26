import { Usuario } from '../tipos';
import { requisicao } from './api';
import { apagarToken, obterToken, salvarToken } from './armazenamento';

/**
 * Sessão do usuário: cadastro, login, "quem sou eu" e sair.
 *
 * Onde o token fica guardado depende da plataforma (ver armazenamento.ts): no celular, no cofre
 * criptografado do sistema (o token dá acesso a dados de saúde, RNF08); no navegador da equipe,
 * só enquanto a aba estiver aberta.
 */
interface Sessao {
  token: string;
  usuario: Usuario;
}

export async function entrar(emailOuCpf: string, senha: string): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/login', {
    metodo: 'POST',
    corpo: { emailOuCpf: emailOuCpf.trim(), senha },
  });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/** Autocadastro com a ficha completa (uma chamada só). A API já devolve o token: entra direto. */
export async function cadastrar(ficha: Record<string, unknown>): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/cadastro', { metodo: 'POST', corpo: ficha });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/**
 * Primeiro acesso (RF27): doadora já cadastrada (ex.: pela equipe) cria a senha confirmando
 * CPF + data de nascimento. A API devolve o token: já entra no app.
 */
export async function primeiroAcesso(dados: { cpf: string; dataNascimento: string; senha: string }): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/primeiro-acesso', { metodo: 'POST', corpo: dados });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/** Busca o usuário do token guardado. Sem token guardado → null (precisa entrar). */
export async function buscarUsuarioLogado(): Promise<Usuario | null> {
  const token = await obterToken();
  if (!token) return null;
  return requisicao<Usuario>('/auth/me', { autenticada: true });
}

export async function sair(): Promise<void> {
  await apagarToken();
}
