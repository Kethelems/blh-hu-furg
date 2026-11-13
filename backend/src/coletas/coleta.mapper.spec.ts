import { alertaDaDoadora } from './coleta.mapper';

/** Coleta em aberto de doadora que deixou de estar apta ou foi arquivada: só sinaliza (decisão da autora). */
describe('alertaDaDoadora', () => {
  const coleta = (statusColeta: string, statusCadastro: string, statusAptidao: string) =>
    ({ statusColeta, doadora: { statusCadastro, statusAptidao } }) as never;

  it('coleta em aberto de doadora apta e ativa: sem aviso', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'apta'))).toBeNull();
  });

  it('exames vencidos (aptidão volta a pendente): avisa em pedida e agendada', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'pendente'))).toBe('pendente');
    expect(alertaDaDoadora(coleta('solicitada', 'ativo', 'pendente'))).toBe('pendente');
  });

  it('não apta e arquivada também avisam; arquivada tem prioridade', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'nao_apta'))).toBe('nao_apta');
    expect(alertaDaDoadora(coleta('agendada', 'arquivado', 'apta'))).toBe('arquivada');
  });

  it('coleta já realizada ou cancelada não avisa (é histórico)', () => {
    expect(alertaDaDoadora(coleta('realizada', 'arquivado', 'pendente'))).toBeNull();
    expect(alertaDaDoadora(coleta('cancelada', 'ativo', 'nao_apta'))).toBeNull();
  });
});
