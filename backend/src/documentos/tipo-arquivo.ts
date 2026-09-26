/**
 * Descobre o tipo real do arquivo pelos primeiros bytes (a "assinatura" do formato).
 *
 * Por que não confiar na extensão ou no tipo informado no upload? Os dois são escolhidos por
 * quem envia: um executável renomeado para "exame.pdf" chegaria com tipo "application/pdf".
 * A assinatura faz parte do conteúdo: todo PDF começa com "%PDF", todo PNG com 89 50 4E 47,
 * e todo JPG com FF D8 FF.
 *
 * Formatos aceitos: os do protótipo (JPG, PNG ou PDF), foto do documento ou exame em PDF.
 */
export interface TipoArquivo {
  mime: 'application/pdf' | 'image/png' | 'image/jpeg';
  extensao: 'pdf' | 'png' | 'jpg';
}

const ASSINATURAS: Array<{ bytes: number[]; tipo: TipoArquivo }> = [
  { bytes: [0x25, 0x50, 0x44, 0x46], tipo: { mime: 'application/pdf', extensao: 'pdf' } }, // %PDF
  { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], tipo: { mime: 'image/png', extensao: 'png' } },
  { bytes: [0xff, 0xd8, 0xff], tipo: { mime: 'image/jpeg', extensao: 'jpg' } },
];

export function detectarTipoArquivo(conteudo: Uint8Array): TipoArquivo | null {
  const encontrada = ASSINATURAS.find(({ bytes }) => bytes.every((byte, i) => conteudo[i] === byte));
  return encontrada?.tipo ?? null;
}

/** 10 MB, limite do protótipo ("JPG, PNG ou PDF · até 10MB"). */
export const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024;
