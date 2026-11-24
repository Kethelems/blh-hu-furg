import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { PropsTela } from '../navegacao';
import { PrimeiroAcessoScreen } from '../screens/PrimeiroAcessoScreen';
import { primeiroAcesso } from '../services/sessao';

/** Criar ou redefinir a senha com o código de acesso da equipe (decisão da autora em 2026-11-24). */

jest.mock('../services/sessao', () => ({ primeiroAcesso: jest.fn() }));
const mockEntrou = jest.fn();
jest.mock('../sessao/SessaoContext', () => ({ useSessao: () => ({ entrou: mockEntrou }), useUsuarioOpcional: () => null }));

const primeiroAcessoSimulado = primeiroAcesso as jest.Mock;
const props = { navigation: { navigate: jest.fn() }, route: { key: 'PrimeiroAcesso', name: 'PrimeiroAcesso', params: undefined } } as unknown as PropsTela<'PrimeiroAcesso'>;

async function preencher(codigo: string) {
  await fireEvent.changeText(screen.getByLabelText('CPF'), '52998224725');
  await fireEvent.changeText(screen.getByLabelText('Código de acesso'), codigo);
  await fireEvent.changeText(screen.getByLabelText('Criar senha'), 'minhaSenha123');
  await fireEvent.changeText(screen.getByLabelText('Confirmar senha'), 'minhaSenha123');
  await fireEvent.press(screen.getByText('Criar senha e entrar'));
}

describe('PrimeiroAcessoScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('envia o CPF e o código (sem data de nascimento) e abre a sessão', async () => {
    const usuario = { id: 2, nome: 'Carla', perfil: 'doadora' };
    primeiroAcessoSimulado.mockResolvedValue(usuario);
    await render(<PrimeiroAcessoScreen {...props} />);
    await preencher('483920');

    expect(primeiroAcessoSimulado).toHaveBeenCalledWith({ cpf: '52998224725', codigo: '483920', senha: 'minhaSenha123' });
    expect(mockEntrou).toHaveBeenCalledWith(usuario);
  });

  it('código incompleto: avisa na tela e nem chama a API', async () => {
    await render(<PrimeiroAcessoScreen {...props} />);
    await preencher('4839');

    expect(screen.getByText('Informe o código de 6 números.')).toBeTruthy();
    expect(primeiroAcessoSimulado).not.toHaveBeenCalled();
  });

  it('"Pedir código pelo WhatsApp" abre a conversa com a mensagem pronta, sem CPF', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await render(<PrimeiroAcessoScreen {...props} />);
    await fireEvent.press(screen.getByText('Pedir código pelo WhatsApp'));

    const url = abrir.mock.calls[0][0];
    expect(url).toMatch(/^https:\/\/wa\.me\/555332338880\?text=/);
    expect(decodeURIComponent(url)).toContain('código de acesso');
    expect(decodeURIComponent(url)).not.toMatch(/CPF/);
  });
});
