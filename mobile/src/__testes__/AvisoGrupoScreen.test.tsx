import { fireEvent, render, screen } from '@testing-library/react-native';
import { PropsTela } from '../navegacao';
import { avisar, confirmar } from '../dialogos';
import { AvisoGrupoScreen } from '../screens/AvisoGrupoScreen';
import { ErroApi } from '../services/api';
import { buscarModelos, enviarAvisoEmGrupo } from '../services/comunicacao';

/** Aviso da equipe para um grupo (RF18/UC13), com a API e os diálogos simulados. */

jest.mock('../services/comunicacao', () => ({ buscarModelos: jest.fn(), enviarAvisoEmGrupo: jest.fn() }));
jest.mock('../dialogos', () => ({ confirmar: jest.fn(), avisar: jest.fn() }));
jest.mock('../sessao/SessaoContext', () => ({ useUsuarioOpcional: () => null, useSessao: () => ({}) }));
// Fora do navegador de telas: o "busca ao abrir a tela" vira um efeito comum.
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { ...jest.requireActual('@react-navigation/native'), useFocusEffect: (efeito: () => void) => useEffect(efeito, [efeito]) };
});

const enviar = enviarAvisoEmGrupo as jest.Mock;
const goBack = jest.fn();
const props = { navigation: { goBack }, route: { key: 'AvisoGrupo', name: 'AvisoGrupo' } } as unknown as PropsTela<'AvisoGrupo'>;

describe('AvisoGrupoScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (buscarModelos as jest.Mock).mockResolvedValue([{ id: 'agradecimento', titulo: 'Agradecimento', texto: 'Muito obrigada pela sua doação!' }]);
    (confirmar as jest.Mock).mockResolvedValue(true);
  });

  it('sem texto: aponta o campo e não envia', async () => {
    await render(<AvisoGrupoScreen {...props} />);
    await fireEvent.press(screen.getByText('Enviar aviso'));
    expect(screen.getByText('Escreva o aviso.')).toBeTruthy();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('"quem tem coleta num dia" sem escolher o dia: pede o dia', async () => {
    await render(<AvisoGrupoScreen {...props} />);
    await fireEvent.press(screen.getByText('Quem tem coleta num dia'));
    await fireEvent.changeText(screen.getByLabelText('Aviso'), 'A rota vai atrasar.');
    await fireEvent.press(screen.getByText('Enviar aviso'));
    expect(screen.getByText('Escolha o dia das coletas.')).toBeTruthy();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('modelo rápido preenche o texto; confirma, envia e volta', async () => {
    enviar.mockResolvedValue({ enviadas: 3 });
    await render(<AvisoGrupoScreen {...props} />);
    await fireEvent.press(await screen.findByText('Agradecimento'));
    await fireEvent.press(screen.getByText('Enviar aviso'));

    expect(confirmar).toHaveBeenCalled();
    expect(enviar).toHaveBeenCalledWith({ grupo: 'aptas', data: undefined, bairro: null, mensagem: 'Muito obrigada pela sua doação!' });
    expect(avisar).toHaveBeenCalledWith('Aviso enviado', '3 doadoras receberam o aviso no aplicativo.');
    expect(goBack).toHaveBeenCalled();
  });

  it('cancelou a confirmação: não envia', async () => {
    (confirmar as jest.Mock).mockResolvedValue(false);
    await render(<AvisoGrupoScreen {...props} />);
    await fireEvent.changeText(screen.getByLabelText('Aviso'), 'Oi');
    await fireEvent.press(screen.getByText('Enviar aviso'));
    expect(enviar).not.toHaveBeenCalled();
  });

  it('grupo vazio (422 da API): mostra a mensagem e continua na tela', async () => {
    enviar.mockRejectedValue(new ErroApi('Nenhuma doadora neste grupo. Confira a data e o bairro.', 422));
    await render(<AvisoGrupoScreen {...props} />);
    await fireEvent.changeText(screen.getByLabelText('Aviso'), 'Oi');
    await fireEvent.press(screen.getByText('Enviar aviso'));

    expect(await screen.findByText('Nenhuma doadora neste grupo. Confira a data e o bairro.')).toBeTruthy();
    expect(goBack).not.toHaveBeenCalled();
  });
});
