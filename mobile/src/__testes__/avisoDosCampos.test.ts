import { avisoDosCampos } from '../screens/CadastroScreen';

/**
 * Aviso acima do botão "Continuar" do cadastro. Sem ele, quando o campo com erro estava fora da tela
 * (ex.: a senha, no fim da etapa 1), parecia que o botão não funcionava.
 */
describe('avisoDosCampos', () => {
  it('sem erro, sem aviso', () => {
    expect(avisoDosCampos([])).toBeNull();
  });

  it('um campo: cita o nome que aparece na tela', () => {
    expect(avisoDosCampos(['senha'])).toBe('Confira o campo destacado em vermelho: Criar senha.');
  });

  it('vários campos: lista com vírgula e "e" no último', () => {
    expect(avisoDosCampos(['aguaEncanada', 'possuiFreezer', 'energiaEletrica'])).toBe(
      'Confira os campos destacados em vermelho: Água encanada, Refrigerador/freezer em casa e Energia elétrica.',
    );
  });

  it('campo do bebê usa o nome do campo do bebê', () => {
    expect(avisoDosCampos(['bebe.dataNascimento'])).toBe('Confira o campo destacado em vermelho: Data de nascimento do bebê.');
  });

  it('campo sem nome conhecido: aviso genérico, nunca o nome técnico', () => {
    expect(avisoDosCampos(['campoNovo'])).toBe('Confira os campos destacados em vermelho.');
  });
});
