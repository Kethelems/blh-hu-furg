import { ValidationOptions, registerDecorator } from 'class-validator';
import { hojeNoBlh } from '../datas';

/**
 * Data AAAA-MM-DD que existe. O JavaScript transforma 30/02 em 01/03 sem avisar, por isso a data
 * é remontada e comparada com o texto.
 */
export function dataValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

/** Data válida que não está no futuro. */
export function dataPassadaValida(valor: string): boolean {
  if (!dataValida(valor)) return false;
  // Compara com o hoje de Rio Grande, não com o UTC do servidor.
  return new Date(`${valor}T00:00:00Z`).getTime() <= hojeNoBlh().getTime();
}

function criarDecorator(nome: string, validar: (valor: string) => boolean) {
  return (opcoes?: ValidationOptions) => (objeto: object, propriedade: string) =>
    registerDecorator({
      name: nome,
      target: objeto.constructor,
      propertyName: propriedade,
      options: opcoes,
      validator: { validate: (valor: unknown) => typeof valor === 'string' && validar(valor) },
    });
}

export const IsDataPassada = criarDecorator('isDataPassada', dataPassadaValida);

/** Data que pode ser futura (ex.: agendamento). Se pode ser passada é decidido no Service. */
export const IsDataValida = criarDecorator('isDataValida', dataValida);
