import { ValidationOptions, registerDecorator } from 'class-validator';

/**
 * Confere se um CPF (só dígitos) é válido pelo cálculo dos dois dígitos verificadores.
 *
 * Como funciona o cálculo (Receita Federal):
 * - 1º dígito: multiplica os 9 primeiros números por 10, 9, ..., 2, soma, e faz (soma * 10) % 11.
 *   Se der 10, o dígito é 0.
 * - 2º dígito: mesma coisa com os 10 primeiros números e pesos 11, 10, ..., 2.
 *
 * CPFs com todos os dígitos iguais (000.000.000-00, 111.111.111-11...) passam no cálculo,
 * mas não existem de verdade; por isso são recusados antes.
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

/** Remove pontos, traço e espaços: "123.456.789-09" → "12345678909" (formato gravado no banco). */
export function somenteDigitos(valor: unknown): unknown {
  return typeof valor === 'string' ? valor.replace(/\D/g, '') : valor;
}

/** Decorator de DTO: @IsCpf({ message: 'Informe um CPF válido.' }) */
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
