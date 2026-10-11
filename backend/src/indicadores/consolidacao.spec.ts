import { consolidar, percentualDaMeta, RegistroParaIndicador } from './consolidacao';

const leite = (dados: Partial<RegistroParaIndicador> = {}): RegistroParaIndicador => ({
  dia: '2026-10-05',
  tipo: 'coleta_leite',
  bairro: 'Centro',
  volumeMl: 300,
  volumeDescartadoMl: null,
  resultadoLaboratorio: 'aguardando',
  ...dados,
});
const kit = (dados: Partial<RegistroParaIndicador> = {}): RegistroParaIndicador =>
  leite({ tipo: 'entrega_kit', volumeMl: null, resultadoLaboratorio: null, ...dados });

describe('consolidar (UC14)', () => {
  it('sem registros: tudo zero, listas vazias (ausência de dado não é erro)', () => {
    expect(consolidar([])).toEqual({
      atendimentos: 0,
      coletasLeite: 0,
      entregasKit: 0,
      volumeColetadoMl: 0,
      descartadoColetaMl: 0,
      descartadoLaboratorioMl: 0,
      descartadoTotalMl: 0,
      percentualDescartado: 0,
      laboratorio: { aguardando: 0, aproveitados: 0, descartados: 0 },
      porDia: [],
      porBairro: [],
    });
  });

  it('atendimentos = toda visita realizada; entrega de kit não soma volume', () => {
    const r = consolidar([leite(), leite({ volumeMl: 200 }), kit()]);
    expect(r).toMatchObject({ atendimentos: 3, coletasLeite: 2, entregasKit: 1, volumeColetadoMl: 500 });
  });

  it('descarte na coleta e no laboratório separados; o laboratório não conta de novo o que saiu na coleta', () => {
    const r = consolidar([
      leite({ volumeMl: 300, volumeDescartadoMl: 100, resultadoLaboratorio: 'descartado' }), // sobraram 200 para o laboratório
      leite({ volumeMl: 200, resultadoLaboratorio: 'aproveitado' }),
      leite({ volumeMl: 100, volumeDescartadoMl: 100, resultadoLaboratorio: 'descartado' }), // nada sobrou: 0 no laboratório
    ]);
    expect(r).toMatchObject({
      volumeColetadoMl: 600,
      descartadoColetaMl: 200,
      descartadoLaboratorioMl: 200,
      descartadoTotalMl: 400,
      percentualDescartado: 66.7,
      laboratorio: { aguardando: 0, aproveitados: 1, descartados: 2 },
    });
  });

  it('volumes com decimal somam sem erro de arredondamento', () => {
    expect(consolidar([leite({ volumeMl: 0.1 }), leite({ volumeMl: 0.2 })]).volumeColetadoMl).toBe(0.3);
  });

  it('por dia em ordem de data; por bairro do maior volume, juntando grafias do mesmo bairro', () => {
    const r = consolidar([
      leite({ dia: '2026-10-07', bairro: 'Cassino', volumeMl: 100 }),
      leite({ dia: '2026-10-05', bairro: 'Centro', volumeMl: 250 }),
      leite({ dia: '2026-10-07', bairro: ' centro ', volumeMl: 150 }),
      kit({ dia: '2026-10-06', bairro: null }), // entrega no posto
    ]);
    expect(r.porDia).toEqual([
      { data: '2026-10-05', volumeMl: 250 },
      { data: '2026-10-07', volumeMl: 250 },
    ]);
    expect(r.porBairro).toEqual([
      { bairro: 'Centro', atendimentos: 2, volumeMl: 400 },
      { bairro: 'Cassino', atendimentos: 1, volumeMl: 100 },
      { bairro: null, atendimentos: 1, volumeMl: 0 },
    ]);
  });
});

describe('percentualDaMeta', () => {
  it('converte ml em litros e calcula com uma casa; pode passar de 100%', () => {
    expect(percentualDaMeta(62_000, 100)).toBe(62);
    expect(percentualDaMeta(33_333, 100)).toBe(33.3);
    expect(percentualDaMeta(120_000, 100)).toBe(120);
  });

  it('sem meta definida: null (não é zero, é "não definida")', () => {
    expect(percentualDaMeta(5_000, null)).toBeNull();
  });
});
