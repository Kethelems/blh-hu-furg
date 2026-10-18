import { moradiaVazia, validarMoradia, validarVoce, voceVazio } from '../formularios/ficha';

/** Validação da ficha no app (a API valida de novo; aqui é para avisar antes de enviar). */

const voceValido = () => ({ ...voceVazio(), nome: 'Maria da Silva', email: 'maria@email.com', cpf: '529.982.247-25', dataNascimento: '20/04/1995' });

describe('validarVoce', () => {
  it('ficha completa não tem erro', () => {
    expect(validarVoce(voceValido())).toEqual({});
  });

  it('aponta cada campo com problema, com mensagem em português', () => {
    const erros = validarVoce({ ...voceValido(), nome: 'Ma', email: 'maria', cpf: '123', telefone: '5399' });
    expect(erros).toMatchObject({
      nome: 'Informe o nome completo.',
      email: 'Informe um e-mail válido.',
      cpf: 'Informe um CPF válido.',
      telefone: 'Informe um telefone válido com DDD.',
    });
  });
});

describe('validarMoradia', () => {
  const respondida = { ...moradiaVazia(), aguaEncanada: true, redeEsgoto: true, possuiFreezer: true, energiaEletrica: true };

  it('endereço é livre: "Rua Visconde de Mauá 817" não é erro', () => {
    expect(validarMoradia({ ...respondida, endereco: 'Rua Visconde de Mauá 817' })).toEqual({});
  });

  it('as quatro condições de moradia são obrigatórias', () => {
    expect(validarMoradia(moradiaVazia())).toMatchObject({
      aguaEncanada: 'Responda sim ou não.',
      redeEsgoto: 'Responda sim ou não.',
      possuiFreezer: 'Responda sim ou não.',
      energiaEletrica: 'Responda sim ou não.',
    });
  });

  it('CEP, se preenchido, precisa de 8 números', () => {
    expect(validarMoradia({ ...respondida, cep: '962' }).cep).toBe('Informe um CEP válido (8 dígitos).');
    expect(validarMoradia({ ...respondida, cep: '96200-000' }).cep).toBeUndefined();
  });
});
