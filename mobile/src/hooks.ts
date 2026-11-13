import { HeaderHeightContext } from '@react-navigation/elements';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingViewProps, Platform } from 'react-native';
import { ErroApi, MetaPaginacao } from './services/api';
import { confirmar } from './dialogos';

const MENSAGEM_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.';
export const mensagemDeErro = (e: unknown) => (e instanceof ErroApi ? e.message : MENSAGEM_GENERICA);

/**
 * Busca os dados ao abrir a tela e sempre que ela volta a aparecer. Devolve dados, erro e carregando.
 * dependencias: valores (ex.: filtros) que, quando mudam, fazem buscar de novo.
 */
export function useCarregar<T>(buscar: () => Promise<T>, dependencias: readonly unknown[] = []) {
  const [dados, setDados] = useState<T | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;
  // Número da última busca. Se o filtro muda no meio de uma busca, a resposta antiga chega
  // depois e é ignorada, para não aparecer na tela no lugar da mais nova.
  const ultimaBusca = useRef(0);

  const recarregar = useCallback(async () => {
    const estaBusca = ++ultimaBusca.current;
    setCarregando(true);
    setErro(null);
    try {
      const resultado = await buscarRef.current();
      if (estaBusca === ultimaBusca.current) setDados(resultado);
    } catch (e) {
      if (estaBusca === ultimaBusca.current) setErro(mensagemDeErro(e));
    } finally {
      if (estaBusca === ultimaBusca.current) setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recarregar();
    }, [recarregar]),
  );

  // Filtros mudaram: busca de novo. Na abertura não, porque o useFocusEffect acima já buscou.
  const chave = JSON.stringify(dependencias);
  const primeiraVez = useRef(true);
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    void recarregar();
  }, [chave, recarregar]);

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

/** O texto só "chega" depois de alguns instantes sem digitação, para não buscar a cada letra. */
export function useComEspera(texto: string, ms = 400): string {
  const [aplicado, setAplicado] = useState(texto.trim());
  useEffect(() => {
    const espera = setTimeout(() => setAplicado(texto.trim()), ms);
    return () => clearTimeout(espera);
  }, [texto, ms]);
  return aplicado;
}

type Modo = 'inicio' | 'mais' | 'atualizar';

/**
 * Lista paginada da API, com "carregar mais" ao rolar e "puxar para atualizar". Recarrega ao
 * voltar para a tela e quando "buscar" muda (o chamador usa useCallback com os filtros).
 * Respostas de consultas antigas são ignoradas, para a troca rápida de filtro não misturar listas.
 */
export function useListaPaginada<T>(buscar: (pagina: number) => Promise<{ itens: T[]; meta: MetaPaginacao }>) {
  const [itens, setItens] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [modo, setModo] = useState<Modo | null>('inicio');
  const [erro, setErro] = useState<string | null>(null);
  const consultaAtual = useRef(0);

  const carregar = useCallback(
    async (paginaDesejada: number, novoModo: Modo) => {
      const numero = ++consultaAtual.current;
      setModo(novoModo);
      setErro(null);
      try {
        const { itens: novos, meta } = await buscar(paginaDesejada);
        if (numero !== consultaAtual.current) return;
        setItens((atuais) => (paginaDesejada === 1 ? novos : [...atuais, ...novos]));
        setTotal(meta.total);
        setPagina(paginaDesejada);
      } catch (e) {
        if (numero === consultaAtual.current) setErro(mensagemDeErro(e));
      } finally {
        if (numero === consultaAtual.current) setModo(null);
      }
    },
    [buscar],
  );

  useFocusEffect(
    useCallback(() => {
      void carregar(1, 'inicio');
    }, [carregar]),
  );

  const temMais = itens.length < total;
  return {
    itens,
    total,
    erro,
    carregando: modo === 'inicio',
    carregandoMais: modo === 'mais',
    atualizando: modo === 'atualizar',
    recarregar: () => void carregar(1, 'inicio'),
    atualizar: () => void carregar(1, 'atualizar'),
    carregarMais: () => {
      if (temMais && modo === null) void carregar(pagina + 1, 'mais');
    },
  };
}

export type ListaPaginada<T> = ReturnType<typeof useListaPaginada<T>>;

/**
 * Props do KeyboardAvoidingView para o teclado não cobrir o campo em edição. Desde o Android 15 o
 * app ocupa a tela toda (edge-to-edge) e o sistema não encolhe mais a tela quando o teclado abre:
 * o app precisa abrir o espaço, no Android e no iPhone. O deslocamento é a altura do cabeçalho
 * (com a barra de status), porque o componente mede a própria posição a partir de baixo do
 * cabeçalho e o teclado, a partir do topo da tela. Sem cabeçalho, vale 0.
 */
export function useAjusteTeclado(): Pick<KeyboardAvoidingViewProps, 'behavior' | 'keyboardVerticalOffset'> {
  const alturaCabecalho = useContext(HeaderHeightContext) ?? 0;
  if (Platform.OS === 'web') return {}; // no navegador o teclado é físico
  return { behavior: 'padding', keyboardVerticalOffset: alturaCabecalho };
}
