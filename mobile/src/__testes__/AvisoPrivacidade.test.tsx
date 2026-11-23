import { fireEvent, render, screen } from '@testing-library/react-native';
import { AvisoPrivacidade } from '../componentes/AvisoPrivacidade';

/** Aviso de privacidade do cadastro (LGPD): só informa, sem caixa de consentimento. */
describe('AvisoPrivacidade', () => {
  it('mostra o resumo e abre o aviso completo com as quatro partes', async () => {
    await render(<AvisoPrivacidade />);
    expect(screen.getByText(/Seus dados são usados só pelo BLH HU-FURG/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Ler o aviso de privacidade completo'));
    for (const titulo of ['Quais dados pedimos', 'Para que usamos', 'Quem tem acesso', 'Seus direitos']) {
      expect(screen.getByText(titulo)).toBeTruthy();
    }
  });

  it('não tem caixa de "aceito": a base legal é a tutela da saúde, não o consentimento', async () => {
    await render(<AvisoPrivacidade />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('no cadastro pela equipe, o texto é para ler junto com a doadora', async () => {
    await render(<AvisoPrivacidade paraEquipe />);
    expect(screen.getByText(/Leia para a doadora/)).toBeTruthy();
  });
});
