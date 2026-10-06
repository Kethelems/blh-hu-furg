/**
 * Identifica o tipo do arquivo pelos primeiros bytes (assinatura), e não pela extensão ou pelo
 * tipo informado, que podem ser falsificados por quem envia. Aceita JPG, PNG e PDF.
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

/** Limite de 10 MB por arquivo. */
export const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024;
