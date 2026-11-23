import { alertaDaDoadora, coletaParaApi } from './coleta.mapper';

/** Coleta em aberto de doadora que deixou de estar apta ou foi arquivada: só sinaliza (decisão da autora). */
describe('alertaDaDoadora', () => {
  const coleta = (statusColeta: string, statusCadastro: string, statusAptidao: string, coletaComExamesAAtualizar = false) =>
    ({ statusColeta, doadora: { statusCadastro, statusAptidao, coletaComExamesAAtualizar } }) as never;

  it('coleta em aberto de doadora apta e ativa: sem aviso', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'apta'))).toBeNull();
  });

  it('exames vencidos (aptidão volta a pendente): avisa em pedida e agendada', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'pendente'))).toBe('pendente');
    expect(alertaDaDoadora(coleta('solicitada', 'ativo', 'pendente'))).toBe('pendente');
  });

  it('pendente liberada pela equipe com exames a atualizar: aviso próprio, não o de pendente', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'pendente', true))).toBe('exames_a_atualizar');
  });

  it('não apta e arquivada também avisam; arquivada tem prioridade', () => {
    expect(alertaDaDoadora(coleta('agendada', 'ativo', 'nao_apta'))).toBe('nao_apta');
    expect(alertaDaDoadora(coleta('agendada', 'arquivado', 'apta'))).toBe('arquivada');
  });

  it('coleta já realizada ou cancelada não avisa (é histórico)', () => {
    expect(alertaDaDoadora(coleta('realizada', 'arquivado', 'pendente'))).toBeNull();
    expect(alertaDaDoadora(coleta('cancelada', 'ativo', 'nao_apta'))).toBeNull();
  });

  // "Pediu outra data" (decisão da autora em 2026-11-20): só enquanto espera novo agendamento.
  it('pediuOutraData: só na coleta "solicitada" que tem a data do pedido', () => {
    const base = { id: 7, doadoraId: 2, tipo: 'coleta_leite', dataAgendada: null, periodo: null, localColeta: 'domiciliar', postoSelecionado: null, endereco: 'Rua A, 1', bairro: 'Centro', quantidadeFrascos: 2, observacoes: null, confirmadaEm: null, motivoForaDaRota: null, criadoEm: new Date(), registroColeta: null, doadora: { matricula: '1', statusCadastro: 'ativo', statusAptidao: 'apta', coletaComExamesAAtualizar: false, usuario: { nome: 'Maria' } } };
    expect(coletaParaApi({ ...base, statusColeta: 'solicitada', pediuOutraDataEm: new Date() } as never).pediuOutraData).toBe(true);
    expect(coletaParaApi({ ...base, statusColeta: 'solicitada', pediuOutraDataEm: null } as never).pediuOutraData).toBe(false);
    expect(coletaParaApi({ ...base, statusColeta: 'agendada', pediuOutraDataEm: new Date() } as never).pediuOutraData).toBe(false);
  });
});
