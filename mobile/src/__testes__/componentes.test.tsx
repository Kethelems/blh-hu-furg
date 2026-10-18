import { fireEvent, render, screen } from '@testing-library/react-native';
import { Botao } from '../componentes/Botao';
import { ChipsEscolha } from '../componentes/Lista';
import { Mensagem } from '../componentes/Mensagem';
import { ContadorNaoLidas } from '../componentes/Selo';

/** Componentes usados em várias telas: testados como a pessoa usa (texto na tela e toque). */

describe('Botao', () => {
  it('toque chama a ação', async () => {
    const acao = jest.fn();
    await render(<Botao titulo="Salvar" aoPressionar={acao} />);
    await fireEvent.press(screen.getByText('Salvar'));
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it('carregando: não aceita outro toque (evita enviar duas vezes) e avisa o leitor de tela', async () => {
    const acao = jest.fn();
    await render(<Botao titulo="Salvar" aoPressionar={acao} carregando />);
    const botao = screen.getByRole('button');
    await fireEvent.press(botao);
    expect(acao).not.toHaveBeenCalled();
    expect(botao.props.accessibilityState).toMatchObject({ busy: true });
  });

  it('desabilitado: não aceita toque', async () => {
    const acao = jest.fn();
    await render(<Botao titulo="Tenho leite disponível" aoPressionar={acao} desabilitado />);
    await fireEvent.press(screen.getByRole('button'));
    expect(acao).not.toHaveBeenCalled();
  });
});

describe('ChipsEscolha', () => {
  const opcoes = [
    { valor: null, rotulo: 'Todas' },
    { valor: 'Pelotas/RS', rotulo: 'Pelotas' },
  ];

  it('marca a opção atual e avisa a escolhida ao tocar', async () => {
    const aoMudar = jest.fn();
    await render(<ChipsEscolha<string | null> rotulo="Cidade" opcoes={opcoes} valor={null} aoMudar={aoMudar} />);

    expect(screen.getByText('Cidade')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Todas' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('radio', { name: 'Pelotas' }).props.accessibilityState).toMatchObject({ checked: false });

    await fireEvent.press(screen.getByText('Pelotas'));
    expect(aoMudar).toHaveBeenCalledWith('Pelotas/RS');
  });
});

describe('Mensagem', () => {
  it('mostra o texto', async () => {
    await render(<Mensagem texto="Não foi possível conectar ao servidor." />);
    expect(screen.getByText('Não foi possível conectar ao servidor.')).toBeTruthy();
  });
});

describe('ContadorNaoLidas', () => {
  it('mostra o número e, acima de 99, "99+"; o leitor de tela ouve o rótulo', async () => {
    await render(<ContadorNaoLidas valor={3} rotulo="notificações novas" />);
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByLabelText('3 notificações novas')).toBeTruthy();

    await render(<ContadorNaoLidas valor={150} rotulo="não lidas" />);
    expect(screen.getByText('99+')).toBeTruthy();
  });
});
