import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { ErroApi } from './services/api';

const MENSAGEM_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.';
export const mensagemDeErro = (e: unknown) => (e instanceof ErroApi ? e.message : MENSAGEM_GENERICA);

/**
 * Busca dados da API ao abrir a tela e toda vez que ela volta a ficar visível (ex.: depois de
 * editar e voltar, a tela anterior mostra o dado atualizado). Expõe os três estados que toda
 * tela precisa tratar: carregando, erro (com "tentar de novo") e os dados.
 */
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

/**
 * Pergunta "Descartar alterações?" se a pessoa tentar sair da tela (botão voltar, gesto)
 * com o formulário alterado e não salvo. Sem isso, o "voltar" do Android apagaria em silêncio
 * um cadastro meio preenchido.
 */
export function useAvisoAoSair(temAlteracoesNaoSalvas: boolean) {
  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (evento) => {
        if (!temAlteracoesNaoSalvas) return;
        evento.preventDefault();
        Alert.alert('Descartar alterações?', 'O que você preencheu nesta tela ainda não foi salvo.', [
          { text: 'Continuar editando', style: 'cancel' },
          { text: 'Descartar', style: 'destructive', onPress: () => navigation.dispatch(evento.data.action) },
        ]);
      }),
    [navigation, temAlteracoesNaoSalvas],
  );
}
