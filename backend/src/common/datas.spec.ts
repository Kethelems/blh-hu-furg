import { periodoDeHojeJaPassou } from './datas';

/** Agendar para hoje: o período não pode ter acabado (hora de Rio Grande, UTC-3). */
describe('periodoDeHojeJaPassou', () => {
  const as = (horaRioGrande: string) => new Date(`2026-11-18T${horaRioGrande}:00-03:00`);

  it('manhã vai até 12h', () => {
    expect(periodoDeHojeJaPassou('manha', as('11:59'))).toBe(false);
    expect(periodoDeHojeJaPassou('manha', as('12:00'))).toBe(true);
  });

  it('tarde vai até 17h', () => {
    expect(periodoDeHojeJaPassou('tarde', as('16:59'))).toBe(false);
    expect(periodoDeHojeJaPassou('tarde', as('17:00'))).toBe(true);
    expect(periodoDeHojeJaPassou('tarde', as('22:00'))).toBe(true);
  });

  it('usa a hora de Rio Grande, não a do servidor (UTC)', () => {
    // 19:30 UTC = 16:30 em Rio Grande: a tarde ainda não acabou.
    expect(periodoDeHojeJaPassou('tarde', new Date('2026-11-18T19:30:00Z'))).toBe(false);
  });
});
