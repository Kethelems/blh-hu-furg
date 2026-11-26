import { fireEvent, render, screen } from '@testing-library/react-native';
import { PropsTela } from '../navegacao';
import { DoadorasScreen } from '../screens/DoadorasScreen';
import { listarDoadoras } from '../services/doadoras';

/** Lista de doadoras da equipe, no modo normal e no modo "Nova mensagem" (escolher para conversar). */

jest.mock('../services/doadoras', () => ({ listarDoadoras: jest.fn() }));
jest.mock('../sessao/SessaoContext', () => ({ useUsuarioOpcional: () => null, useSessao: () => ({}) }));
// Fora do navegador de telas: o "busca ao abrir a tela" vira um efeito comum.
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { ...jest.requireActual('@react-navigation/native'), useFocusEffect: (efeito: () => void) => useEffect(efeito, [efeito]) };
});

const listar = listarDoadoras as jest.Mock;
const navigate = jest.fn();
const replace = jest.fn();

const carla = {
  id: 12,
  nome: 'Carla Exemplo',
  cpf: '82519374691',
  matricula: 'BLH-0152',
  bairro: 'Centro',
  cidade: 'Rio Grande',
  distanciaKmBlh: null,
  statusAptidao: 'apta',
  statusCadastro: 'ativo',
  kitEntregue: true,
};

function abrir(params?: PropsTela<'Doadoras'>['route']['params']) {
  const props = { navigation: { navigate, replace }, route: { key: 'Doadoras', name: 'Doadoras', params } } as unknown as PropsTela<'Doadoras'>;
  return render(<DoadorasScreen {...props} />);
}

describe('DoadorasScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listar.mockResolvedValue({ itens: [carla], meta: { total: 1, page: 1, pageSize: 20, totalPages: 1 } });
  });

  it('modo normal: abre em "Em análise" e tocar na doadora abre o cadastro', async () => {
    await abrir();
    await fireEvent.press(await screen.findByText('Carla Exemplo'));
    expect(listar).toHaveBeenCalledWith(expect.objectContaining({ statusCadastro: 'ativo', statusAptidao: 'pendente' }));
    expect(navigate).toHaveBeenCalledWith('DoadoraDetalhe', { doadoraId: 12 });
    expect(replace).not.toHaveBeenCalled();
  });

  it('Nova mensagem: busca em todas e tocar na doadora abre a conversa no lugar da lista', async () => {
    await abrir({ paraMensagem: true });
    await fireEvent.press(await screen.findByText('Carla Exemplo'));
    // "Todas": sem filtro de status, para a equipe poder escrever a qualquer doadora.
    expect(listar).toHaveBeenCalledWith({ busca: undefined, page: 1, pageSize: 20 });
    expect(replace).toHaveBeenCalledWith('Conversa', { doadoraId: 12, nome: 'Carla Exemplo' });
    expect(navigate).not.toHaveBeenCalled();
  });
});
