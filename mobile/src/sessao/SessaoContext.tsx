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

  const valor = useMemo<ValorSessao>(
    () => ({
      usuario,
      aviso,
      entrou: (u) => {
        setAviso(null);
        setUsuario(u);
      },
      atualizarUsuario: (parcial) => setUsuario((atual) => (atual ? { ...atual, ...parcial } : atual)),
      encerrar,
    }),
    [usuario, aviso, encerrar],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de <SessaoProvider>.');
  return valor;
}
