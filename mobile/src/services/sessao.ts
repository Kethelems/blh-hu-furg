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

/** RF27: resposta do login com Google. Sem cadastro, vêm nome e e-mail para abrir o cadastro. */
export type ResultadoGoogle = { novoCadastro: false; usuario: Usuario } | { novoCadastro: true; nome: string; email: string };

export async function entrarComGoogle(idToken: string): Promise<ResultadoGoogle> {
  const resposta = await requisicao<{ novoCadastro: boolean; token?: string; usuario?: Usuario; nome?: string; email?: string }>('/auth/google', {
    metodo: 'POST',
    corpo: { idToken },
  });
  if (resposta.novoCadastro) return { novoCadastro: true, nome: resposta.nome ?? '', email: resposta.email ?? '' };
  await salvarToken(resposta.token!);
  return { novoCadastro: false, usuario: resposta.usuario! };
}

/** Autocadastro; a API já devolve o token. */
export async function cadastrar(ficha: Record<string, unknown>): Promise<Usuario> {
  const sessao = await requisicao<Sessao>('/auth/cadastro', { metodo: 'POST', corpo: ficha });
  await salvarToken(sessao.token);
  return sessao.usuario;
}

/** RF27: primeiro acesso com CPF e data de nascimento. */
/** Criar ou redefinir a senha com o CPF e o código de acesso gerado pela equipe (RF27). */
export async function primeiroAcesso(dados: { cpf: string; codigo: string; senha: string }): Promise<Usuario> {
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
