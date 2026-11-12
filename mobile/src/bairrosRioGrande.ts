/**
 * Bairros, distritos e localidades de Rio Grande para a doadora escolher no cadastro
 * (decisão da autora em 2026-11-11). Escolher da lista evita erro de digitação, que mandaria
 * a coleta para o dia errado: a RN01 compara o bairro com a lista da rota de sexta no backend
 * (backend/src/coletas/rotas.ts). Por isso os nomes da rota de sexta são escritos igual aqui.
 */
export const BAIRROS_RIO_GRANDE = [
  'América',
  'Barra Falsa',
  'Bolaxa',
  'Capão Seco',
  'Carreiros',
  'Cassino',
  'Castelo Branco',
  'Centro',
  'Cidade de Águeda',
  'Cidade Nova',
  'COHAB I',
  'COHAB II',
  'COHAB IV',
  'Distrito Domingos Petroline',
  'Frederico Ernesto Buchholz',
  'Getúlio Vargas',
  'Hidráulica',
  'Ilha da Torotama',
  'Ilha dos Marinheiros',
  'Lagoa',
  'Lar Gaúcho',
  'Miguel de Castro Moreira',
  'Nossa Senhora dos Navegantes',
  'Parque Marinha',
  'Parque Residencial Coelho',
  'Parque Residencial Jardim do Sol',
  'Parque Residencial Salgado Filho',
  'Parque Residencial São Pedro',
  'Povo Novo',
  'Profilurb',
  'Quinta',
  'Santa Rita de Cássia',
  'São Paulo',
  'Senandes',
  'Taim',
  'Vila Bernardeth',
  'Vila Junção',
  'Vila Maria',
  'Vila Maria José',
  'Vila Militar',
  'Vila Nossa Senhora de Fátima',
  'Vila Rural',
  'Vila Santa Rosa',
  'Vila Santa Tereza',
  'Vila São João',
  'Vila São Jorge',
  'Vila São Miguel',
  'Zona Portuária',
] as const;

/** Para a busca: ignora maiúsculas, acentos e espaços extras (como o backend faz na RN01). */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Bairros cujo nome contém o texto buscado. Busca vazia devolve a lista inteira. */
export function filtrarBairros(busca: string): string[] {
  const termo = normalizar(busca);
  return BAIRROS_RIO_GRANDE.filter((b) => normalizar(b).includes(termo));
}

/** O bairro salvo está na lista? Se não, a tela abre direto no modo "digitar". */
export function bairroDaLista(bairro: string): boolean {
  const alvo = normalizar(bairro);
  return BAIRROS_RIO_GRANDE.some((b) => normalizar(b) === alvo);
}
