import { somenteDigitos } from './cpf.validator';

/**
 * Transformações aplicadas nos DTOs ANTES da validação (usadas com @Transform).
 *
 * Os formulários do app mandam "" quando um campo opcional fica em branco. Para o banco,
 * "não informado" é null, então texto vazio vira null. Assim uma busca por "campos não
 * preenchidos" não precisa procurar por dois valores diferentes.
 */
type Valor = { value: unknown };

/** Remove espaços das pontas; "" vira null. */
export const textoOpcional = ({ value }: Valor) => {
  if (typeof value !== 'string') return value;
  const aparado = value.trim();
  return aparado === '' ? null : aparado;
};

/** Mantém só os dígitos; "" vira null. Ex.: "(53) 99999-8888" → "53999998888". */
export const digitosOpcionais = ({ value }: Valor) => {
  const digitos = somenteDigitos(value);
  return digitos === '' ? null : digitos;
};

/** CEP gravado sempre como "96200-000", aceite ele com ou sem traço. */
export const cepFormatado = ({ value }: Valor) => {
  const digitos = somenteDigitos(value);
  if (digitos === '') return null;
  return typeof digitos === 'string' && digitos.length === 8 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : value;
};
