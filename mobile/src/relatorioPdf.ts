import { isoParaDataBr, litros, nomeDoMes, numeroParaTextoBr } from './formularios/conversores';
import { escapar } from './pdf';
import { IndicadoresColetas, ResumoIndicadores } from './tipos';

/**
 * Relatório de indicadores em PDF (UC14), montado no app a partir dos mesmos dados da tela de
 * Relatórios. Só números agregados, sem nome de doadora (LGPD). A impressão fica em pdf.ts.
 */

export interface FiltrosDoRelatorio {
  cidade: string | null;
  bairro: string | null;
}

const linha = (rotulo: string, valor: string) => `<tr><td>${escapar(rotulo)}</td><td class="num">${escapar(valor)}</td></tr>`;

export function htmlDoRelatorio(dados: IndicadoresColetas, resumo: ResumoIndicadores | undefined, filtros: FiltrosDoRelatorio, geradoEm = new Date()): string {
  const periodo = dados.dataInicio === dados.dataFim ? isoParaDataBr(dados.dataInicio) : `${isoParaDataBr(dados.dataInicio)} a ${isoParaDataBr(dados.dataFim)}`;
  const filtrosTexto = [filtros.cidade ? `Cidade: ${filtros.cidade}` : 'Todas as cidades', filtros.bairro ? `Bairro: ${filtros.bairro}` : null].filter(Boolean).join(' · ');
  const meta = resumo?.meta.litros ?? null;
  const geracao = geradoEm.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório BLH ${escapar(periodo)}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #3b3329; font-size: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 18px 0 6px; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
  .sub { color: #6b5d4d; margin: 0; }
  .cards { display: flex; gap: 8px; margin-top: 14px; }
  .card { flex: 1; border: 1px solid #ccc; border-radius: 6px; padding: 8px; }
  .card b { display: block; font-size: 17px; }
  table { width: 100%; border-collapse: collapse; }
  td, th { text-align: left; padding: 4px 6px; border-bottom: 1px solid #e3ddd3; }
  th { font-size: 11px; color: #6b5d4d; }
  .num { text-align: right; white-space: nowrap; }
  .rodape { margin-top: 24px; color: #6b5d4d; font-size: 10px; }
</style></head><body>
  <h1>Banco de Leite Humano HU-FURG · Relatório de coletas</h1>
  <p class="sub">Período: ${escapar(periodo)} · ${escapar(filtrosTexto)}</p>
  <p class="sub">Gerado em ${escapar(geracao)}</p>

  <div class="cards">
    ${resumo ? `<div class="card">Doadoras ativas<b>${resumo.doadorasAtivas}</b></div>` : ''}
    <div class="card">Volume coletado<b>${escapar(litros(dados.volumeColetadoMl))}</b></div>
    <div class="card">Atendimentos<b>${dados.atendimentos}</b>${dados.coletasLeite} coletas · ${dados.entregasKit} kits</div>
    <div class="card">Descartado<b>${escapar(litros(dados.descartadoTotalMl))}</b>${escapar(numeroParaTextoBr(dados.percentualDescartado))}% do coletado</div>
  </div>

  ${
    resumo
      ? `<h2>Meta de captação de ${escapar(nomeDoMes(resumo.mes))}</h2><table>${
          meta === null
            ? linha('Meta', 'não definida')
            : linha('Meta', `${numeroParaTextoBr(meta)} L`) + linha('Captado no mês', litros(resumo.volumeColetadoMl)) + linha('Atingido', `${numeroParaTextoBr(resumo.meta.percentualAtingido ?? 0)}%`)
        }</table>`
      : ''
  }

  <h2>Descarte</h2>
  <table>
    ${linha('Na coleta (não conformidade)', litros(dados.descartadoColetaMl))}
    ${linha('No laboratório (análise de acidez)', litros(dados.descartadoLaboratorioMl))}
    ${linha('Total', `${litros(dados.descartadoTotalMl)} (${numeroParaTextoBr(dados.percentualDescartado)}%)`)}
  </table>

  <h2>Laboratório (frascos)</h2>
  <table>
    ${linha('Aproveitados', String(dados.laboratorio.aproveitados))}
    ${linha('Descartados', String(dados.laboratorio.descartados))}
    ${linha('Aguardando resultado', String(dados.laboratorio.aguardando))}
  </table>

  <h2>Volume por dia</h2>
  ${
    dados.porDia.length === 0
      ? '<p>Nenhuma coleta de leite no período.</p>'
      : `<table><tr><th>Dia</th><th class="num">Volume</th></tr>${dados.porDia.map((d) => linha(isoParaDataBr(d.data), litros(d.volumeMl))).join('')}</table>`
  }

  <h2>Por bairro</h2>
  ${
    dados.porBairro.length === 0
      ? '<p>Nenhuma visita no período.</p>'
      : `<table><tr><th>Bairro</th><th class="num">Visitas</th><th class="num">Volume</th></tr>${dados.porBairro
          .map((b) => `<tr><td>${escapar(b.bairro ?? 'Entrega em posto')}</td><td class="num">${b.atendimentos}</td><td class="num">${escapar(litros(b.volumeMl))}</td></tr>`)
          .join('')}</table>`
  }

  <p class="rodape">Gerado pelo App BLH. Atendimentos = visitas realizadas (coletas de leite e entregas de kit). Descarte no laboratório conta só o que restou do frasco após o descarte na coleta.</p>
</body></html>`;
}
