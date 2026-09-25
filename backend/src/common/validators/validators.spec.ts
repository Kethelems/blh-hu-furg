import { cpfValido } from './cpf.validator';
import { dataPassadaValida } from './data.validator';

describe('cpfValido', () => {
  it.each(['52998224725', '11144477735'])('aceita CPF com dígitos verificadores corretos (%s)', (cpf) => {
    expect(cpfValido(cpf)).toBe(true);
  });

  it.each([
    ['dígito verificador errado', '52998224724'],
    ['todos os dígitos iguais', '11111111111'],
    ['menos de 11 dígitos', '5299822472'],
    ['com letras', '5299822472a'],
    ['com pontuação (deve chegar só com dígitos)', '529.982.247-25'],
  ])('recusa: %s', (_caso, cpf) => {
    expect(cpfValido(cpf)).toBe(false);
  });
});

describe('dataPassadaValida', () => {
  it('aceita data passada no formato AAAA-MM-DD', () => {
    expect(dataPassadaValida('1995-04-20')).toBe(true);
  });

  it.each([
    ['data que não existe', '2024-02-30'],
    ['formato brasileiro', '20/04/1995'],
    ['data no futuro', '2999-01-01'],
    ['texto qualquer', 'ontem'],
  ])('recusa: %s', (_caso, data) => {
    expect(dataPassadaValida(data)).toBe(false);
  });
});
