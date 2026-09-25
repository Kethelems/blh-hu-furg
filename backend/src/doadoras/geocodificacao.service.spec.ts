import { ConfigService } from '@nestjs/config';
import { GeocodificacaoService, distanciaHaversineKm } from './geocodificacao.service';

const BLH = { latitude: -32.0292698, longitude: -52.1027608 };

const config = {
  get: (chave: string) =>
    ({
      BLH_LATITUDE: String(BLH.latitude),
      BLH_LONGITUDE: String(BLH.longitude),
      GEOCODIFICACAO_URL: 'https://geocodificacao.teste/search',
      GEOCODIFICACAO_USER_AGENT: 'App-BLH-teste',
    })[chave],
} as unknown as ConfigService;

describe('distanciaHaversineKm', () => {
  it('distância zero para o mesmo ponto', () => {
    expect(distanciaHaversineKm(BLH, BLH)).toBe(0);
  });

  it('1 grau de latitude ≈ 111 km (referência conhecida)', () => {
    const umGrauAoSul = { latitude: BLH.latitude - 1, longitude: BLH.longitude };
    expect(distanciaHaversineKm(BLH, umGrauAoSul)).toBeCloseTo(111.19, 1);
  });
});

describe('GeocodificacaoService', () => {
  const fetchOriginal = global.fetch;
  let fetchFalso: jest.Mock;
  const service = new GeocodificacaoService(config);

  beforeEach(() => {
    fetchFalso = jest.fn();
    global.fetch = fetchFalso;
  });
  afterAll(() => {
    global.fetch = fetchOriginal;
  });

  const responder = (corpo: unknown, ok = true) => fetchFalso.mockResolvedValue({ ok, status: ok ? 200 : 503, json: async () => corpo });

  it('calcula a distância em km (2 casas) a partir das coordenadas encontradas', async () => {
    // Rua General Osório, Rio Grande (coordenadas reais do OpenStreetMap)
    responder([{ lat: '-32.0299979', lon: '-52.0983585' }]);

    const km = await service.calcularDistanciaKm({ endereco: 'Rua General Osório, 320', cidade: 'Rio Grande/RS' });

    expect(km).toBeCloseTo(0.42, 1);
    expect(Number.isInteger(km! * 100)).toBe(true);
  });

  it('busca por rua + cidade + estado separados (formato "Rio Grande/RS")', async () => {
    responder([{ lat: '-32.03', lon: '-52.09' }]);

    await service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: 'São José do Norte/RS' });

    const url = new URL(fetchFalso.mock.calls[0][0]);
    expect(url.searchParams.get('street')).toBe('Rua A, 10');
    expect(url.searchParams.get('city')).toBe('São José do Norte');
    expect(url.searchParams.get('state')).toBe('RS');
    expect(fetchFalso.mock.calls[0][1].headers['User-Agent']).toBe('App-BLH-teste');
  });

  it('endereço não encontrado no mapa → null (não inventa distância)', async () => {
    responder([]);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua Inventada, 999', cidade: 'Rio Grande/RS' })).resolves.toBeNull();
  });

  it('serviço fora do ar ou lento → null, sem lançar erro (o cadastro é salvo mesmo assim)', async () => {
    fetchFalso.mockRejectedValue(new Error('timeout'));
    await expect(service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: 'Rio Grande/RS' })).resolves.toBeNull();

    responder({}, false);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: 'Rio Grande/RS' })).resolves.toBeNull();
  });

  it('sem rua ou sem cidade → null, sem chamar o serviço', async () => {
    await expect(service.calcularDistanciaKm({ endereco: null, cidade: 'Rio Grande/RS' })).resolves.toBeNull();
    await expect(service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: ' ' })).resolves.toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
