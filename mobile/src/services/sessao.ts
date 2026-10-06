import { Usuario } from '../tipos';
import { requisicao } from './api';
import { apagarToken, obterToken, salvarToken } from './armazenamento';

/** Cadastro, login, usuário atual e sair. O token é guardado conforme a plataforma (armazenamento.ts). */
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

/** Autocadastro; a API já devolve o token. */
export async function cadastrar(ficha: Record<string, unknown>): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/cadastro', { metodo: 'POST', corpo: ficha });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/** RF27: primeiro acesso com CPF e data de nascimento. */
export async function primeiroAcesso(dados: { cpf: string; dataNascimento: string; senha: string }): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/primeiro-acesso', { metodo: 'POST', corpo: dados });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/** Usuário do token guardado (null se não houver token). */
export async function buscarUsuarioLogado(): Promise<Usuario | null> {
  const token = await obterToken();
  if (!token) return null;
  return requisicao<Usuario>('/auth/me', { autenticada: true });
}

export async function sair(): Promise<void> {
  await apagarToken();
}
