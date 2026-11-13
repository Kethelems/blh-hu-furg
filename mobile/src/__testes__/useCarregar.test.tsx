import { act, renderHook } from '@testing-library/react-native';
import { useCarregar } from '../hooks';

// Fora do navegador de telas: o "busca ao abrir a tela" vira um efeito comum.
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (efeito: () => void) => useEffect(efeito, [efeito]), useNavigation: () => ({}) };
});

/** Promessa que o teste resolve quando quiser, para simular respostas fora de ordem. */
function adiada<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((r) => (resolver = r));
  return { promessa, resolver };
}

describe('useCarregar', () => {
  it('resposta antiga que chega depois da nova é ignorada', async () => {
    const antiga = adiada<string>();
    const nova = adiada<string>();
    const buscar = jest.fn().mockReturnValueOnce(antiga.promessa).mockReturnValueOnce(nova.promessa);

    const { result, rerender } = await renderHook(({ filtro }: { filtro: string }) => useCarregar(buscar, [filtro]), { initialProps: { filtro: 'a' } });
    await rerender({ filtro: 'b' }); // o filtro mudou: segunda busca

    await act(async () => nova.resolver('resultado de b'));
    await act(async () => antiga.resolver('resultado de a')); // a antiga chega por último

    expect(result.current.dados).toBe('resultado de b');
    expect(result.current.carregando).toBe(false);
  });
});
