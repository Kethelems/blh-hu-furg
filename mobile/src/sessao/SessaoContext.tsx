import { ReactNode, createContext, useCallback, useContext, useMemo, useState } from 'react';
import { sair } from '../services/sessao';
import { Usuario } from '../tipos';

/** Usuário logado, disponível para qualquer tela (Context API). */
interface ValorSessao {
  usuario: Usuario | null;
  /** Aviso para a tela de login (ex.: sessão expirada). */
  aviso: string | null;
  entrou: (usuario: Usuario) => void;
  /** Atualiza os dados em memória depois de editar o cadastro. */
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

  // useCallback mantém as funções estáveis, para não causar laço em efeitos que dependem delas.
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

/** Usuário logado sem exigir o provider (null fora dele), para componentes usados fora da sessão. */
export function useUsuarioOpcional(): Usuario | null {
  return useContext(Contexto)?.usuario ?? null;
}
