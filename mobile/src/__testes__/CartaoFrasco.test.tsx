import { render, screen } from '@testing-library/react-native';
import { CartaoFrasco, validadeDoLeite } from '../componentes/CartaoFrasco';
import { hojeIso, somarDias } from '../formularios/conversores';

/** Validade de 15 dias do leite no frasco (decisão da autora em 2026-11-19). */
describe('validadeDoLeite', () => {
  it('vence 15 dias depois do primeiro dia no frasco e conta os dias que faltam', () => {
    expect(validadeDoLeite('2026-11-07', '2026-11-19')).toEqual({ vence: '2026-11-22', faltam: 3 });
    expect(validadeDoLeite('2026-11-01', '2026-11-19')).toEqual({ vence: '2026-11-16', faltam: -3 });
  });
});

describe('CartaoFrasco', () => {
  it('sem data informada: explica os 15 dias e pede o dia em que começou', async () => {
    await render(<CartaoFrasco doadoraId={2} inicioFrasco={null} aoSalvar={jest.fn()} />);
    expect(screen.getByText(/até 15 dias/)).toBeTruthy();
    expect(screen.getByText('Salvar data')).toBeTruthy();
  });

  it('com data: mostra até quando vale e quantos dias faltam', async () => {
    const inicio = somarDias(hojeIso(), -5);
    await render(<CartaoFrasco doadoraId={2} inicioFrasco={inicio} aoSalvar={jest.fn()} />);
    expect(screen.getByText(/faltam 10 dias/)).toBeTruthy();
  });

  it('passou dos 15 dias: pede para falar com a equipe antes de entregar', async () => {
    await render(<CartaoFrasco doadoraId={2} inicioFrasco={somarDias(hojeIso(), -16)} aoSalvar={jest.fn()} />);
    expect(screen.getByText(/Passou dos 15 dias/)).toBeTruthy();
  });
});
