import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { RedesSociais } from '../componentes/RedesSociais';

/** Atalhos "Siga o BLH" na Home da doadora (pedido da equipe do BLH em 2026-11-19). */
describe('RedesSociais', () => {
  it('abre o Instagram e o Facebook oficiais do BLH', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await render(<RedesSociais />);

    await fireEvent.press(screen.getByLabelText('Abrir o Instagram do Banco de Leite do HU-FURG'));
    await fireEvent.press(screen.getByLabelText('Abrir o Facebook do Banco de Leite do HU-FURG'));

    expect(abrir).toHaveBeenNthCalledWith(1, 'https://www.instagram.com/blh_hufurghubrasil/');
    expect(abrir).toHaveBeenNthCalledWith(2, 'https://www.facebook.com/blhhufurg');
  });
});
