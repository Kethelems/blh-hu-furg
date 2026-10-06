import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErroApi } from './services/api';
import { confirmar } from './dialogos';

const MENSAGEM_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.';
export const mensagemDeErro = (e: unknown) => (e instanceof ErroApi ? e.message : MENSAGEM_GENERICA);

/** Busca os dados ao abrir a tela e sempre que ela volta a aparecer. Devolve dados, erro e carregando. */
export function useCarregar<T>(buscar: () => Promise<T>) {
  const [dados, setDados] = useState<T | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      setDados(await buscarRef.current());
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recarregar();
    }, [recarregar]),
  );

  return { dados, erro, carregando, recarregar };
}

/** Pergunta se quer descartar as alterações ao sair de um formulário não salvo. */
export function useAvisoAoSair(temAlteracoesNaoSalvas: boolean) {
  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (evento) => {
        if (!temAlteracoesNaoSalvas) return;
        evento.preventDefault();
        void confirmar({
          titulo: 'Descartar alterações?',
          mensagem: 'O que você preencheu nesta tela ainda não foi salvo.',
          confirmar: 'Descartar',
          cancelar: 'Continuar editando',
          destrutivo: true,
        }).then((descartar) => descartar && navigation.dispatch(evento.data.action));
      }),
    [navigation, temAlteracoesNaoSalvas],
  );
}
