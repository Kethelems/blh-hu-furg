import { somenteDigitos } from './cpf.validator';

/**
 * Transformações aplicadas antes da validação (@Transform). Campo em branco ("") vira null,
 * para "não informado" ter um só valor no banco.
 */
type Valor = { value: unknown };

/** Remove espaços das pontas; "" vira null. */
export const textoOpcional = ({ value }: Valor) => {
  if (typeof value !== 'string') return value;
  const aparado = value.trim();
  return aparado === '' ? null : aparado;
};

/** Mantém só os dígitos; "" vira null. */
export const digitosOpcionais = ({ value }: Valor) => {
  const digitos = somenteDigitos(value);
  return digitos === '' ? null : digitos;
};

/** CEP sempre gravado como "96200-000", com ou sem traço na entrada. */
export const cepFormatado = ({ value }: Valor) => {
  const digitos = somenteDigitos(value);
  if (digitos === '') return null;
  return typeof digitos === 'string' && digitos.length === 8 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : value;
};
