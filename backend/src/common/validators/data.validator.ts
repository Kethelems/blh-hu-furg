import { ValidationOptions, registerDecorator } from 'class-validator';

/**
 * Confere se o texto é uma data no formato AAAA-MM-DD que existe de verdade e não está no futuro.
 *
 * "Existe de verdade": 2024-02-30 tem o formato certo, mas não existe. O JavaScript
 * "corrige" para 01/03 sem avisar, então a data é remontada e comparada com o texto original.
 */
export function dataPassadaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;

  const data = new Date(`${valor}T00:00:00Z`);
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== valor) return false;

  return data.getTime() <= Date.now();
}

/** Decorator de DTO: @IsDataPassada({ message: 'Informe uma data de nascimento válida.' }) */
export function IsDataPassada(opcoes?: ValidationOptions) {
  return (objeto: object, propriedade: string) =>
    registerDecorator({
      name: 'isDataPassada',
      target: objeto.constructor,
      propertyName: propriedade,
      options: opcoes,
      validator: { validate: (valor: unknown) => typeof valor === 'string' && dataPassadaValida(valor) },
    });
}
