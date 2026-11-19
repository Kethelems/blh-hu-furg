import {
  agoraNoBlh,
  cpfValido,
  dataBrParaIso,
  dataPorExtenso,
  isoParaDataBr,
  litros,
  mascaraCpf,
  mascaraData,
  mascaraHora,
  momentoCurto,
  numeroBrParaNumero,
  proximosDias,
  somarDias,
} from '../formularios/conversores';

/** Conversões usadas em todo o app: um erro aqui aparece em várias telas ao mesmo tempo. */

describe('litros', () => {
  it('abaixo de 1 litro mostra em ml, para não esconder volumes pequenos', () => {
    expect(litros(50)).toBe('50 ml');
    expect(litros(950)).toBe('950 ml');
    expect(litros(150.5)).toBe('150,5 ml');
  });

  it('a partir de 1 litro mostra em litros com uma casa e vírgula', () => {
    expect(litros(1000)).toBe('1 L');
    expect(litros(62400)).toBe('62,4 L');
  });
});

describe('datas', () => {
  it('converte dd/mm/aaaa para AAAA-MM-DD e recusa data que não existe', () => {
    expect(dataBrParaIso('20/04/1995')).toBe('1995-04-20');
    expect(dataBrParaIso('30/02/2026')).toBeNull();
    expect(dataBrParaIso('2026')).toBeNull();
  });

  it('volta de AAAA-MM-DD para dd/mm/aaaa', () => {
    expect(isoParaDataBr('2026-10-12')).toBe('12/10/2026');
  });

  it('soma dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('escreve o dia por extenso', () => {
    expect(dataPorExtenso('2026-10-12')).toBe('Segunda-feira, 12 de outubro');
  });

  it('próximos dias da rota: só segunda, quarta e sexta, a partir do início', () => {
    // 2026-10-12 é segunda-feira.
    expect(proximosDias(4, [1, 3, 5], '2026-10-12')).toEqual(['2026-10-12', '2026-10-14', '2026-10-16', '2026-10-19']);
  });
});

describe('fuso de Rio Grande', () => {
  it('usa o horário de Rio Grande, não o do aparelho (o emulador vem em UTC)', () => {
    // 01:30 UTC do dia 12 ainda é 22:30 do dia 11 em Rio Grande.
    expect(agoraNoBlh(new Date('2026-10-12T01:30:00Z'))).toEqual({ dataIso: '2026-10-11', hora: 22, minuto: 30 });
  });

  it('momento curto: hoje, ontem ou a data', () => {
    const agora = new Date('2026-10-12T15:00:00Z'); // 12h em Rio Grande
    expect(momentoCurto('2026-10-12T12:05:00Z', agora)).toBe('hoje, 09:05');
    expect(momentoCurto('2026-10-11T20:40:00Z', agora)).toBe('ontem, 17:40');
    expect(momentoCurto('2026-10-01T12:00:00Z', agora)).toBe('01/10, 09:00');
  });
});

describe('máscaras e números', () => {
  it('máscaras aceitam o que for digitado e só deixam os números no lugar', () => {
    expect(mascaraCpf('52998224725')).toBe('529.982.247-25');
    expect(mascaraData('20041995')).toBe('20/04/1995');
    expect(mascaraHora('1330')).toBe('13:30');
    expect(mascaraHora('13h30')).toBe('13:30');
  });

  it('número com vírgula ou ponto; vazio vira null; texto vira NaN', () => {
    expect(numeroBrParaNumero('85,5')).toBe(85.5);
    expect(numeroBrParaNumero('-2')).toBe(-2);
    expect(numeroBrParaNumero('')).toBeNull();
    expect(numeroBrParaNumero('abc')).toBeNaN();
  });

  it('CPF: confere os dígitos verificadores', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('529.982.247-24')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
  });
});

describe('primeiroDiaParaAgendar (hoje só se o período ainda não acabou)', () => {
  const { primeiroDiaParaAgendar } = jest.requireActual('../formularios/conversores');
  const as = (hora: string) => new Date(`2026-11-18T${hora}:00-03:00`);
  it('tarde: até 16h59 é hoje; a partir das 17h é amanhã', () => {
    expect(primeiroDiaParaAgendar('tarde', as('16:59'))).toBe('2026-11-18');
    expect(primeiroDiaParaAgendar('tarde', as('22:00'))).toBe('2026-11-19');
  });
  it('manhã acaba ao meio-dia', () => {
    expect(primeiroDiaParaAgendar('manha', as('11:00'))).toBe('2026-11-18');
    expect(primeiroDiaParaAgendar('manha', as('12:00'))).toBe('2026-11-19');
  });
});
