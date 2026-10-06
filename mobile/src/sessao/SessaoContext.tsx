import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from 'react';
import { sair } from '../services/sessao';
import { Usuario } from '../tipos';

/**
 * Quem está logado, disponível para qualquer tela (sem passar de mão em mão por props).
 * O App decide qual conjunto de telas mostrar (deslogado / doadora / equipe) a partir daqui.
 */
interface ValorSessao {
  usuario: Usuario | null;
  /** Aviso a mostrar na tela de login (ex.: "sua sessão expirou", "cadastro inativo"). */
  aviso: string | null;
  entrou: (usuario: Usuario) => void;
  /** Atualiza nome/e-mail/status em memória depois de editar o cadastro. */
  atualizarUsuario: (parcial: Partial<Usuario>) => void;
  encerrar: (aviso?: string) => Promise<void>;
}

const Contexto = createContext<ValorSessao | null>(null);

export function SessaoProvider({ inicial, children }: { inicial: Usuario | null; children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(inicial);
  const [aviso, setAviso] = useState<string | null>(null);

  const encerrar = useCallback(async (motivo?: string) => {
    await sair();
    setAviso(motivo ?? null);
    setUsuario(null);
  }, []);

  // useCallback: funções ESTÁVEIS (a mesma a cada render). Uma tela que usa atualizarUsuario como
  // dependência de efeito não entra em laço (efeito atualiza usuário → função nova → efeito de novo).
  const entrou = useCallback((u: Usuario) => {
    setAviso(null);
    setUsuario(u);
  }, []);
  const atualizarUsuario = useCallback((parcial: Partial<Usuario>) => {
    setUsuario((atual) => (atual ? { ...atual, ...parcial } : atual));
  }, []);

  const valor = useMemo<ValorSessao>(
    () => ({ usuario, aviso, entrou, atualizarUsuario, encerrar }),
    [usuario, aviso, entrou, atualizarUsuario, encerrar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de <SessaoProvider>.');
  return valor;
}

/**
 * Quem está logado, SEM exigir o provider: devolve null fora dele (em vez de dar erro).
 * Só para componentes visuais usados também fora da sessão (ex.: o botão da tela de erro ao
 * abrir o app), que precisam saber o perfil apenas para escolher o layout.
 */
export function useUsuarioOpcional(): Usuario | null {
  return useContext(Contexto)?.usuario ?? null;
}
