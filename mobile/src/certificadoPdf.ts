import { isoParaDataBr, litros, MESES } from './formularios/conversores';
import { escapar } from './pdf';

export interface DadosCertificado {
  nome: string;
  matricula: string | null;
  doacoes: number;
  volumeTotalMl: number;
  primeiraDoacao: string | null;
  ultimaDoacao: string | null;
  emitidoEm: string;
}

/** "11 de outubro de 2026" */
const porExtenso = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;

/**
 * Certificado de doadora (UC21): modelo para imprimir e assinar à mão pelo responsável técnico
 * do BLH. A4 deitado. Só nome, matrícula, período e volume (sem CPF nem dado de saúde).
 */
export function htmlDoCertificado(d: DadosCertificado): string {
  const periodo =
    d.primeiraDoacao && d.ultimaDoacao && d.primeiraDoacao !== d.ultimaDoacao
      ? `no período de ${isoParaDataBr(d.primeiraDoacao)} a ${isoParaDataBr(d.ultimaDoacao)}`
      : d.primeiraDoacao
        ? `em ${isoParaDataBr(d.primeiraDoacao)}`
        : '';
  const doacoes = `${d.doacoes} ${d.doacoes === 1 ? 'doação' : 'doações'}`;

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Certificado de doadora · ${escapar(d.nome)}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #3b3329; margin: 0; }
  .moldura { border: 3px double #8a3547; padding: 34px 48px; min-height: 150mm; display: flex; flex-direction: column; justify-content: space-between; text-align: center; }
  .instituicao { font-family: Arial, sans-serif; font-size: 13px; letter-spacing: 2px; text-transform: uppercase; color: #6b5d4d; margin: 0; }
  h1 { font-size: 34px; margin: 18px 0 6px; color: #8a3547; font-weight: normal; }
  .texto { font-size: 18px; line-height: 1.7; margin: 26px auto 0; max-width: 220mm; }
  .nome { font-size: 26px; font-weight: bold; }
  .agradecimento { font-size: 16px; font-style: italic; color: #6b5d4d; margin-top: 18px; }
  .assinaturas { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; font-family: Arial, sans-serif; font-size: 13px; }
  .linha { border-top: 1px solid #3b3329; width: 85mm; padding-top: 6px; }
</style></head><body>
  <div class="moldura">
    <div>
      <p class="instituicao">Hospital Universitário Dr. Miguel Riet Corrêa Jr. · HU-FURG</p>
      <p class="instituicao">Banco de Leite Humano</p>
      <h1>Certificado de Doadora</h1>
      <p class="texto">
        Certificamos que <span class="nome">${escapar(d.nome)}</span>${d.matricula ? `, matrícula ${escapar(d.matricula)},` : ''}
        contribuiu como doadora de leite humano ${escapar(periodo)}, com ${escapar(doacoes)},
        totalizando <strong>${escapar(litros(d.volumeTotalMl))}</strong> de leite humano doado.
      </p>
      <p class="agradecimento">Obrigada por doar vida. Cada frasco faz diferença para os bebês atendidos pelo banco de leite.</p>
    </div>
    <div class="assinaturas">
      <div>Rio Grande, ${escapar(porExtenso(d.emitidoEm))}</div>
      <div class="linha">Responsável técnico do Banco de Leite Humano</div>
    </div>
  </div>
</body></html>`;
}
