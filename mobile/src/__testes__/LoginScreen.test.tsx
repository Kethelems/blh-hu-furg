import { fireEvent, render, screen } from '@testing-library/react-native';
import { PropsTela } from '../navegacao';
import { LoginScreen } from '../screens/LoginScreen';
import { ErroApi } from '../services/api';
import { entrar } from '../services/sessao';

/** Tela de login (UC01) com a API e a sessão simuladas. */

jest.mock('../services/sessao', () => ({ entrar: jest.fn(), entrarComGoogle: jest.fn() }));
const mockEntrou = jest.fn();
jest.mock('../sessao/SessaoContext', () => ({
  useSessao: () => ({ entrou: mockEntrou, aviso: null }),
  useUsuarioOpcional: () => null,
}));

const entrarSimulado = entrar as jest.Mock;
const props = { navigation: { navigate: jest.fn() }, route: { key: 'Login', name: 'Login', params: undefined } } as unknown as PropsTela<'Login'>;

describe('LoginScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sem preencher: avisa e nem chama a API', async () => {
    await render(<LoginScreen {...props} />);
    await fireEvent.press(screen.getByText('Entrar'));
    expect(screen.getByText('Preencha seu e-mail ou CPF e sua senha.')).toBeTruthy();
    expect(entrarSimulado).not.toHaveBeenCalled();
  });

  it('erro da API aparece na tela, em português', async () => {
    entrarSimulado.mockRejectedValue(new ErroApi('E-mail/CPF ou senha incorretos.', 401));
    await render(<LoginScreen {...props} />);
    await fireEvent.changeText(screen.getByLabelText('E-mail ou CPF'), 'maria@email.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senhaErrada1');
    await fireEvent.press(screen.getByText('Entrar'));

    expect(await screen.findByText('E-mail/CPF ou senha incorretos.')).toBeTruthy();
    expect(mockEntrou).not.toHaveBeenCalled();
  });

  it('login certo: abre a sessão com o usuário devolvido pela API', async () => {
    const usuario = { id: 2, nome: 'Maria', perfil: 'doadora' };
    entrarSimulado.mockResolvedValue(usuario);
    await render(<LoginScreen {...props} />);
    await fireEvent.changeText(screen.getByLabelText('E-mail ou CPF'), 'maria@email.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'senhaSegura123');
    await fireEvent.press(screen.getByText('Entrar'));

    expect(entrarSimulado).toHaveBeenCalledWith('maria@email.com', 'senhaSegura123');
    expect(mockEntrou).toHaveBeenCalledWith(usuario);
  });

  it('"Esqueci minha senha" leva à tela de criar senha com o código da equipe', async () => {
    await render(<LoginScreen {...props} />);
    await fireEvent.press(screen.getByText('Esqueci minha senha'));
    expect(props.navigation.navigate).toHaveBeenCalledWith('PrimeiroAcesso');
  });

  it('o botão do Google não aparece fora do app próprio (ex.: Expo Go e testes)', async () => {
    await render(<LoginScreen {...props} />);
    expect(screen.queryByText('Entrar com Google')).toBeNull();
  });
});
