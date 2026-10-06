import { ValidationOptions, registerDecorator } from 'class-validator';
import { hojeNoBlh } from '../datas';

/**
 * Confere se o texto é uma data no formato AAAA-MM-DD que existe de verdade.
 *
 * "Existe de verdade": 2024-02-30 tem o formato certo, mas não existe. O JavaScript
 * "corrige" para 01/03 sem avisar, então a data é remontada e comparada com o texto original.
 */
export function dataValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

/** Data válida (ver dataValida) que não está no futuro. */
export function dataPassadaValida(valor: string): boolean {
  if (!dataValida(valor)) return false;
  // Compara com o "hoje" de Brasília, e não com o relógio UTC do servidor (ver hojeNoBlh).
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

/** Decorator de DTO: @IsDataPassada({ message: 'Informe uma data de nascimento válida.' }) */
export const IsDataPassada = criarDecorator('isDataPassada', dataPassadaValida);

/**
 * Decorator de DTO para data que pode ser futura (ex.: agendamento). Se ela pode ou não estar
 * no passado é regra de negócio, conferida no Service.
 */
export const IsDataValida = criarDecorator('isDataValida', dataValida);
