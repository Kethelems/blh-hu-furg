import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EnderecoParaDistancia {
  endereco?: string | null;
  cidade?: string | null;
}

const TEMPO_LIMITE_MS = 5_000;
const RAIO_TERRA_KM = 6371;

/**
 * RF26: distância em linha reta entre o endereço da doadora e o BLH. O Nominatim (OpenStreetMap)
 * dá as coordenadas e a fórmula de Haversine calcula a distância.
 * Só roda quando o endereço é gravado (regra de negócio) e busca por rua e cidade: só pelo bairro,
 * nos testes, o resultado caiu em outra cidade. Resultado de outra cidade é descartado. Se falhar,
 * a distância fica null e o cadastro é salvo.
 */
@Injectable()
export class GeocodificacaoService {
  private readonly logger = new Logger(GeocodificacaoService.name);

  constructor(private readonly config: ConfigService) {}

  async calcularDistanciaKm(local: EnderecoParaDistancia): Promise<number | null> {
    if (!local.endereco?.trim() || !local.cidade?.trim()) return null;

    const blh = this.coordenadasDoBlh();
    if (!blh) return null;

    const ponto = await this.geocodificar(local.endereco, local.cidade);
    if (!ponto) return null;

    return Math.round(distanciaHaversineKm(blh, ponto) * 100) / 100; // 2 casas, como no banco
  }

  private async geocodificar(endereco: string, cidadeComUf: string): Promise<Coordenadas | null> {
    const url = this.config.get<string>('GEOCODIFICACAO_URL');
    if (!url) return null;

    // "Rio Grande/RS" vira cidade "Rio Grande" e estado "RS".
    const [cidade, estado = 'RS'] = cidadeComUf.split('/').map((parte) => parte.trim());
    // Vários resultados, com o endereço detalhado, para conferir a cidade de cada um (ver abaixo).
    const parametros = new URLSearchParams({
      format: 'jsonv2',
      limit: '5',
      addressdetails: '1',
      countrycodes: 'br',
      street: endereco,
      city: cidade,
      state: estado,
    });

    try {
      const resposta = await fetch(`${url}?${parametros}`, {
        headers: { 'User-Agent': this.config.get<string>('GEOCODIFICACAO_USER_AGENT') ?? 'App-BLH' },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      });
      if (!resposta.ok) {
        this.logger.warn(`Geocodificação respondeu ${resposta.status}; distância não calculada.`);
        return null;
      }
      const resultados = (await resposta.json()) as ResultadoNominatim[];
      // Só vale um resultado da cidade pedida. Quando a rua não existe nela, o Nominatim devolve a
      // de mesmo nome em outra cidade (ex.: "Rua dos Andradas" de Rio Grande caía em Porto Alegre,
      // a 237 km, porque "Rio Grande" também casa com "Rio Grande do Sul").
      const daCidade = resultados.find((r) => ehDaCidade(r, cidade));
      if (!daCidade) return null; // endereço não encontrado na cidade da doadora

      const latitude = Number(daCidade.lat);
      const longitude = Number(daCidade.lon);
      return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
    } catch (erro) {
      this.logger.warn(`Geocodificação indisponível (${erro instanceof Error ? erro.name : 'erro'}); distância não calculada.`);
      return null;
    }
  }

  private coordenadasDoBlh(): Coordenadas | null {
    const latitude = Number(this.config.get('BLH_LATITUDE'));
    const longitude = Number(this.config.get('BLH_LONGITUDE'));
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      this.logger.warn('BLH_LATITUDE/BLH_LONGITUDE não configuradas; distância não calculada.');
      return null;
    }
    return { latitude, longitude };
  }
}

interface Coordenadas {
  latitude: number;
  longitude: number;
}

interface ResultadoNominatim {
  lat: string;
  lon: string;
  address?: Partial<Record<'city' | 'town' | 'village' | 'municipality', string>>;
}

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * O nome da cidade não vem sempre no mesmo campo: Rio Grande vem em "city", São José do Norte em
 * "town" e Pelotas em "municipality" (com "city" = "Sede"). Por isso confere todos.
 */
function ehDaCidade(resultado: ResultadoNominatim, cidade: string): boolean {
  const a = resultado.address ?? {};
  return [a.city, a.town, a.village, a.municipality].some((nome) => nome !== undefined && semAcento(nome) === semAcento(cidade));
}

/** Distância entre dois pontos na superfície da Terra (fórmula de Haversine). */
export function distanciaHaversineKm(a: Coordenadas, b: Coordenadas): number {
  const radianos = (graus: number) => (graus * Math.PI) / 180;
  const dLat = radianos(b.latitude - a.latitude);
  const dLon = radianos(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(radianos(a.latitude)) * Math.cos(radianos(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.sqrt(h));
}
