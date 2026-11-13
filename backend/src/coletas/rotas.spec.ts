import { readFileSync } from 'fs';
import { join } from 'path';
import { BAIRROS_ROTA_SEXTA_MANHA, normalizarBairro, regraDaRota, violacaoRn01 } from './rotas';

// Datas de referência (outubro de 2026): 19 = segunda, 20 = terça, 21 = quarta, 23 = sexta.
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const SEGUNDA = dia('2026-10-19');
const TERCA = dia('2026-10-20');
const QUARTA = dia('2026-10-21');
const SEXTA = dia('2026-10-23');

const domiciliar = (bairro: string) => regraDaRota({ localColeta: 'domiciliar', postoSelecionado: null, bairro });
const posto = (postoSelecionado: string) => regraDaRota({ localColeta: 'posto', postoSelecionado, bairro: null });

describe('RN01: bairro + dia da semana + período', () => {
  describe('domiciliar, demais bairros de Rio Grande: segunda ou quarta à tarde', () => {
    const regra = domiciliar('Centro');

    it('aceita segunda e quarta à tarde', () => {
      expect(violacaoRn01(regra, SEGUNDA, 'tarde')).toBeNull();
      expect(violacaoRn01(regra, QUARTA, 'tarde')).toBeNull();
    });

    it('recusa de manhã, mesmo em dia certo', () => {
      expect(violacaoRn01(regra, SEGUNDA, 'manha')).toMatch(/segunda ou quarta-feira à tarde/);
    });

    it('recusa terça e sexta', () => {
      expect(violacaoRn01(regra, TERCA, 'tarde')).not.toBeNull();
      expect(violacaoRn01(regra, SEXTA, 'tarde')).not.toBeNull();
    });
  });

  describe('domiciliar, caminho para Pelotas (Quinta, Povo Novo e outros): só sexta de manhã', () => {
    it('aceita sexta de manhã', () => {
      expect(violacaoRn01(domiciliar('Quinta'), SEXTA, 'manha')).toBeNull();
      expect(violacaoRn01(domiciliar('Povo Novo'), SEXTA, 'manha')).toBeNull();
    });

    it('recusa sexta à tarde: naquele dia, a tarde é a rota da hidroviária', () => {
      expect(violacaoRn01(domiciliar('Povo Novo'), SEXTA, 'tarde')).toMatch(/sexta-feira de manhã/);
    });

    it('recusa segunda à tarde (rota do centro)', () => {
      expect(violacaoRn01(domiciliar('Quinta'), SEGUNDA, 'tarde')).not.toBeNull();
    });

    it('o bairro digitado de outro jeito continua sendo o mesmo bairro', () => {
      expect(domiciliar('  povo  NOVO ').dias).toEqual([5]);
      expect(normalizarBairro('Povo  Nóvo ')).toBe('povo novo');
    });

    it('distritos e localidades no caminho para Pelotas também são só sexta de manhã (decisão da autora)', () => {
      for (const bairro of ['Ilha da Torotama', 'Torotama', 'Capão Seco', 'Barra Falsa', 'Ilha dos Marinheiros']) {
        expect(domiciliar(bairro).dias).toEqual([5]);
        expect(domiciliar(bairro).periodo).toBe('manha');
      }
    });

    it('Taim e Cassino ficam na rota de segunda e quarta à tarde', () => {
      expect(domiciliar('Taim').dias).toEqual([1, 3]);
      expect(domiciliar('Cassino').dias).toEqual([1, 3]);
    });

    it('bairro parecido não entra na rota de sexta (comparação exata, não "contém")', () => {
      expect(domiciliar('Quintana').dias).toEqual([1, 3]);
    });
  });

  describe('posto', () => {
    it('hidroviária (São José do Norte): só sexta à tarde', () => {
      expect(violacaoRn01(posto('hidroviaria'), SEXTA, 'tarde')).toBeNull();
      expect(violacaoRn01(posto('hidroviaria'), SEXTA, 'manha')).not.toBeNull();
      expect(violacaoRn01(posto('hidroviaria'), QUARTA, 'tarde')).not.toBeNull();
    });

    it('BLH, HE-UFPel e UCPel: qualquer dia e período', () => {
      for (const chave of ['blh_hu_furg', 'he_ufpel', 'hu_ucpel']) {
        expect(violacaoRn01(posto(chave), TERCA, 'manha')).toBeNull();
        expect(violacaoRn01(posto(chave), SEXTA, 'tarde')).toBeNull();
      }
    });
  });
});

/**
 * O app oferece o bairro numa lista (mobile/src/bairrosRioGrande.ts) e a RN01 compara com a lista
 * da rota de sexta daqui. Se os nomes ficarem diferentes, a doadora cai no dia errado sem erro
 * nenhum; este teste quebra antes disso.
 */
describe('lista de bairros do app e rota de sexta do backend', () => {
  it('todo bairro da rota de sexta está escrito igual na lista do app', () => {
    const listaDoApp = readFileSync(join(__dirname, '../../../mobile/src/bairrosRioGrande.ts'), 'utf8');
    // "Torotama" sozinho é só um apelido aceito para quem digita; na lista do app é "Ilha da Torotama".
    const nomes = BAIRROS_ROTA_SEXTA_MANHA.filter((b) => b !== 'Torotama');
    for (const bairro of nomes) expect(listaDoApp).toContain(`'${bairro}'`);
  });
});
