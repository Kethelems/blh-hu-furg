import { htmlDoCertificado } from '../certificadoPdf';
import { escapar } from '../pdf';
import { htmlDoRelatorio } from '../relatorioPdf';
import { IndicadoresColetas } from '../tipos';

/** PDFs montados como HTML: texto digitado (bairro, nome) nunca pode virar código. */

const indicadores = (dados: Partial<IndicadoresColetas> = {}): IndicadoresColetas => ({
  dataInicio: '2026-10-01',
  dataFim: '2026-10-15',
  atendimentos: 4,
  coletasLeite: 3,
  entregasKit: 1,
  volumeColetadoMl: 950,
  descartadoColetaMl: 50,
  descartadoLaboratorioMl: 200,
  descartadoTotalMl: 250,
  percentualDescartado: 26.3,
  laboratorio: { aguardando: 1, aproveitados: 1, descartados: 1 },
  porDia: [{ data: '2026-10-07', volumeMl: 300 }],
  porBairro: [{ bairro: 'Centro', atendimentos: 4, volumeMl: 950 }],
  ...dados,
});

describe('escapar', () => {
  it('troca os caracteres especiais do HTML', () => {
    expect(escapar('<b>"A & B"</b>')).toBe('&lt;b&gt;&quot;A &amp; B&quot;&lt;/b&gt;');
  });
});

describe('relatório de indicadores', () => {
  it('traz período, números e bairros', () => {
    const html = htmlDoRelatorio(indicadores(), undefined, { cidade: null, bairro: null }, new Date('2026-10-15T15:00:00Z'));
    expect(html).toContain('01/10/2026 a 15/10/2026');
    expect(html).toContain('950 ml');
    expect(html).toContain('26,3%');
    expect(html).toContain('Centro');
    expect(html).toContain('Todas as cidades');
  });

  it('bairro digitado com HTML aparece como texto, não como código', () => {
    const html = htmlDoRelatorio(indicadores({ porBairro: [{ bairro: '<script>alert(1)</script>', atendimentos: 1, volumeMl: 10 }] }), undefined, { cidade: null, bairro: null });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('período sem coletas: avisa em vez de tabela vazia', () => {
    const html = htmlDoRelatorio(indicadores({ porDia: [], porBairro: [] }), undefined, { cidade: 'Pelotas/RS', bairro: null });
    expect(html).toContain('Nenhuma coleta de leite no período.');
    expect(html).toContain('Cidade: Pelotas/RS');
  });
});

describe('certificado de doadora', () => {
  const dados = { nome: 'Maria Souza', matricula: '0142', doacoes: 11, volumeTotalMl: 6100, primeiraDoacao: '2026-03-10', ultimaDoacao: '2026-09-30', emitidoEm: '2026-10-15' };

  it('traz nome, matrícula, período, doações, volume e a data por extenso', () => {
    const html = htmlDoCertificado(dados);
    expect(html).toContain('Maria Souza');
    expect(html).toContain('matrícula 0142');
    expect(html).toContain('no período de 10/03/2026 a 30/09/2026');
    expect(html).toContain('11 doações');
    expect(html).toContain('6,1 L');
    expect(html).toContain('Rio Grande, 15 de outubro de 2026');
  });

  it('uma doação só: no singular e com a data única', () => {
    const html = htmlDoCertificado({ ...dados, doacoes: 1, ultimaDoacao: '2026-03-10' });
    expect(html).toContain('1 doação');
    expect(html).toContain('em 10/03/2026');
  });

  it('nome com HTML é escapado', () => {
    expect(htmlDoCertificado({ ...dados, nome: 'Ana <i>Teste</i>' })).toContain('Ana &lt;i&gt;Teste&lt;/i&gt;');
  });
});
