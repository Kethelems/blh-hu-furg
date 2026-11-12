import { BAIRROS_RIO_GRANDE, bairroDaLista, filtrarBairros } from '../bairrosRioGrande';

describe('lista de bairros de Rio Grande', () => {
  it('a busca ignora acentos e maiúsculas', () => {
    expect(filtrarBairros('agueda')).toEqual(['Cidade de Águeda']);
    expect(filtrarBairros('POVO')).toEqual(['Povo Novo']);
  });

  it('busca vazia mostra a lista inteira', () => {
    expect(filtrarBairros('')).toHaveLength(BAIRROS_RIO_GRANDE.length);
  });

  it('busca sem resultado devolve lista vazia (a tela mostra "Meu bairro não está na lista")', () => {
    expect(filtrarBairros('Copacabana')).toEqual([]);
  });

  it('reconhece bairro da lista escrito de outro jeito e identifica bairro fora dela', () => {
    expect(bairroDaLista(' cassino ')).toBe(true);
    expect(bairroDaLista('Bairro Inventado')).toBe(false);
  });

  it('tem os nomes da rota de sexta escritos como no backend (RN01)', () => {
    for (const b of ['Quinta', 'Povo Novo', 'Ilha da Torotama', 'Capão Seco', 'Barra Falsa', 'Ilha dos Marinheiros']) {
      expect(BAIRROS_RIO_GRANDE).toContain(b);
    }
  });
});
