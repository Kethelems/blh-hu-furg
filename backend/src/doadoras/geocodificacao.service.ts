import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EnderecoParaDistancia {
  endereco?: string | null;
  cidade?: string | null;
}

const TEMPO_LIMITE_MS = 5_000;
const RAIO_TERRA_KM = 6371;

/**
 * Calcula distancia_km_blh (RF26): a distância em LINHA RETA entre o endereço da doadora
 * e a sede do BLH.
 *
 * Como funciona:
 * 1. O Nominatim (OpenStreetMap, gratuito e sem chave) transforma o endereço em
 *    latitude/longitude ("geocodificação").
 * 2. A fórmula de Haversine calcula a distância entre esse ponto e o do BLH, considerando
 *    a curvatura da Terra.
 *
 * Decisões:
 * - Só é chamado quando o endereço é gravado (regra de negócio), nunca a cada consulta.
 *   Também evita estourar o limite do Nominatim (1 requisição por segundo).
 * - Busca SÓ por rua + cidade. Nos testes, buscar só pelo bairro ("Cassino, Rio Grande")
 *   devolveu um ponto de OUTRA cidade, a ~100 km. Distância errada é pior que nenhuma:
 *   a equipe planejaria a rota com um número falso. Se não achar, devolve null.
 * - Nunca derruba o cadastro: se o serviço falhar ou demorar, o endereço é salvo mesmo assim,
 *   com distância null, e o problema vai para o log (sem o endereço, que é dado pessoal).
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

    return Math.round(distanciaHaversineKm(blh, ponto) * 100) / 100; // decimal(6,2) no banco
  }

  private async geocodificar(endereco: string, cidadeComUf: string): Promise<Coordenadas | null> {
    const url = this.config.get<string>('GEOCODIFICACAO_URL');
    if (!url) return null;

    // "Rio Grande/RS" (formato do cadastro) → cidade "Rio Grande", estado "RS".
    const [cidade, estado = 'RS'] = cidadeComUf.split('/').map((parte) => parte.trim());
    const parametros = new URLSearchParams({
      format: 'jsonv2',
      limit: '1',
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
      const resultados = (await resposta.json()) as Array<{ lat: string; lon: string }>;
      if (resultados.length === 0) return null; // endereço não encontrado no mapa

      const latitude = Number(resultados[0].lat);
      const longitude = Number(resultados[0].lon);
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

/** Distância entre dois pontos na superfície da Terra (fórmula de Haversine). */
export function distanciaHaversineKm(a: Coordenadas, b: Coordenadas): number {
  const radianos = (graus: number) => (graus * Math.PI) / 180;
  const dLat = radianos(b.latitude - a.latitude);
  const dLon = radianos(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(radianos(a.latitude)) * Math.cos(radianos(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.sqrt(h));
}
