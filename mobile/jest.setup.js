/* Preparação dos testes do app (jest-expo). Simula o que só existe no celular. */

// Área segura da tela (notch, barra de status): valores fixos nos testes.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Token guardado no aparelho: memória simples durante o teste.
jest.mock('expo-secure-store', () => {
  const memoria = new Map();
  return {
    getItemAsync: jest.fn(async (chave) => memoria.get(chave) ?? null),
    setItemAsync: jest.fn(async (chave, valor) => void memoria.set(chave, valor)),
    deleteItemAsync: jest.fn(async (chave) => void memoria.delete(chave)),
  };
});
