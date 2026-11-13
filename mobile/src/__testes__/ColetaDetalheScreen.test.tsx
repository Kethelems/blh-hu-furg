import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { confirmar } from '../dialogos';
import { PropsTela } from '../navegacao';
import { ColetaDetalheScreen } from '../screens/ColetaDetalheScreen';
import { ErroApi } from '../services/api';
import { buscarColeta, pedirOutraData } from '../services/coletas';

/** "Não posso nesse dia": a doadora pede outra data, com a API e os diálogos simulados. */

let mockPerfil = 'doadora';

jest.mock('../services/coletas', () => ({ buscarColeta: jest.fn(), cancelarColeta: jest.fn(), pedirOutraData: jest.fn(), registrarResultado: jest.fn() }));
jest.mock('../dialogos', () => ({ confirmar: jest.fn(), avisar: jest.fn() }));
jest.mock('../sessao/SessaoContext', () => ({ useUsuarioOpcional: () => null, useSessao: () => ({ usuario: { perfil: mockPerfil } }) }));
// Fora do navegador de telas: o "busca ao abrir a tela" vira um efeito comum.
jest.mock('@react-navigation/native', () => {
  const { useEffect } = jest.requireActual('react');
  return { ...jest.requireActual('@react-navigation/native'), useFocusEffect: (efeito: () => void) => useEffect(efeito, [efeito]) };
});

const COLETA = {
  id: 7,
  tipo: 'coleta_leite',
  statusColeta: 'agendada',
  dataAgendada: '2026-11-09',
  periodo: 'tarde',
  localColeta: 'domiciliar',
  postoSelecionado: null,
  endereco: 'Rua A, 1',
  bairro: 'Centro',
  quantidadeFrascos: 3,
  observacoes: null,
  doadora: { id: 2, nome: 'Maria Souza', matricula: '0142' },
  rota: { descricao: 'segunda ou quarta à tarde', dias: [1, 3], periodo: 'tarde' },
  alertaDoadora: null,
  registro: null,
};

const props = { navigation: { navigate: jest.fn() }, route: { key: 'ColetaDetalhe', name: 'ColetaDetalhe', params: { coletaId: 7 } } } as unknown as PropsTela<'ColetaDetalhe'>;
const buscar = buscarColeta as jest.Mock;
const pedir = pedirOutraData as jest.Mock;

describe('ColetaDetalheScreen: pedir outra data', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerfil = 'doadora';
    buscar.mockResolvedValue(COLETA);
    (confirmar as jest.Mock).mockResolvedValue(true);
  });

  it('doadora com coleta agendada: confirma, pede outra data e recarrega', async () => {
    pedir.mockResolvedValue({ ...COLETA, statusColeta: 'solicitada' });
    await render(<ColetaDetalheScreen {...props} />);
    await fireEvent.press(await screen.findByText('Não posso nesse dia'));
    await waitFor(() => expect(pedir).toHaveBeenCalledWith(7));
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(2));
  });

  it('se ela voltar no diálogo, não pede nada', async () => {
    (confirmar as jest.Mock).mockResolvedValue(false);
    await render(<ColetaDetalheScreen {...props} />);
    await fireEvent.press(await screen.findByText('Não posso nesse dia'));
    await waitFor(() => expect(confirmar).toHaveBeenCalled());
    expect(pedir).not.toHaveBeenCalled();
  });

  it('erro da API aparece na tela', async () => {
    pedir.mockRejectedValue(new ErroApi('Esta coleta não está agendada, então não dá para pedir outra data.', 409));
    await render(<ColetaDetalheScreen {...props} />);
    await fireEvent.press(await screen.findByText('Não posso nesse dia'));
    expect(await screen.findByText('Esta coleta não está agendada, então não dá para pedir outra data.')).toBeTruthy();
  });

  it.each([
    ['coleta só solicitada', { statusColeta: 'solicitada' }],
    ['entrega de kit', { tipo: 'entrega_kit' }],
  ])('sem botão: %s', async (_nome, dados) => {
    buscar.mockResolvedValue({ ...COLETA, ...dados });
    await render(<ColetaDetalheScreen {...props} />);
    await screen.findByText('Onde');
    expect(screen.queryByText('Não posso nesse dia')).toBeNull();
  });

  it('a equipe não vê o botão: ela usa "Remarcar"', async () => {
    mockPerfil = 'equipe';
    await render(<ColetaDetalheScreen {...props} />);
    await screen.findByText('Remarcar');
    expect(screen.queryByText('Não posso nesse dia')).toBeNull();
  });
});

describe('ColetaDetalheScreen: coleta em aberto de doadora que deixou de estar apta', () => {
  beforeEach(() => jest.clearAllMocks());

  it('equipe vê o aviso, e a coleta continua com as ações normais (só sinaliza, não bloqueia)', async () => {
    mockPerfil = 'equipe';
    buscar.mockResolvedValue({ ...COLETA, alertaDoadora: 'pendente' });
    await render(<ColetaDetalheScreen {...props} />);
    expect(await screen.findByText(/Doadora com aptidão pendente/)).toBeTruthy();
    expect(screen.getByText('Registrar coleta')).toBeTruthy();
  });

  it('a doadora não vê o aviso', async () => {
    mockPerfil = 'doadora';
    buscar.mockResolvedValue({ ...COLETA, alertaDoadora: 'pendente' });
    await render(<ColetaDetalheScreen {...props} />);
    await screen.findByText('Onde');
    expect(screen.queryByText(/aptidão pendente/)).toBeNull();
  });
});
