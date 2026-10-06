import { ValidationOptions, registerDecorator } from 'class-validator';

/**
 * Valida o CPF pelos dois dígitos verificadores (pesos 10 a 2 e 11 a 2, resto da divisão por 11).
 * CPFs com todos os dígitos iguais passam no cálculo, mas não existem, então são recusados antes.
 */
export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf)) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const digitos = cpf.split('').map(Number);
  const calcularDigito = (quantidade: number): number => {
    let soma = 0;
    for (let i = 0; i < quantidade; i++) {
      soma += digitos[i] * (quantidade + 1 - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return calcularDigito(9) === digitos[9] && calcularDigito(10) === digitos[10];
}

/** Só os dígitos, que é como o CPF fica gravado. */
export function somenteDigitos(valor: unknown): unknown {
  return typeof valor === 'string' ? valor.replace(/\D/g, '') : valor;
}

export function IsCpf(opcoes?: ValidationOptions) {
  return (objeto: object, propriedade: string) =>
    registerDecorator({
      name: 'isCpf',
      target: objeto.constructor,
      propertyName: propriedade,
      options: opcoes,
      validator: { validate: (valor: unknown) => typeof valor === 'string' && cpfValido(valor) },
    });
}
