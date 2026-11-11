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
    responder([{ lat: '-32.0299979', lon: '-52.0983585', address: { city: 'Rio Grande' } }]);

    const km = await service.calcularDistanciaKm({ endereco: 'Rua General Osório, 320', cidade: 'Rio Grande/RS' });

    expect(km).toBeCloseTo(0.42, 1);
    expect(Number.isInteger(km! * 100)).toBe(true);
  });

  it('busca por rua + cidade + estado separados (formato "Rio Grande/RS")', async () => {
    responder([{ lat: '-32.03', lon: '-52.09', address: { town: 'São José do Norte' } }]);

    await service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: 'São José do Norte/RS' });

    const url = new URL(fetchFalso.mock.calls[0][0]);
    expect(url.searchParams.get('street')).toBe('Rua A, 10');
    expect(url.searchParams.get('city')).toBe('São José do Norte');
    expect(url.searchParams.get('state')).toBe('RS');
    expect(url.searchParams.get('addressdetails')).toBe('1');
    expect(fetchFalso.mock.calls[0][1].headers['User-Agent']).toBe('App-BLH-teste');
  });

  it('rua só existe em outra cidade → null, em vez de uma distância errada', async () => {
    // Caso real: "Rua dos Andradas" pedida em Rio Grande; o mapa devolveu a de Porto Alegre (237 km).
    responder([{ lat: '-30.0277', lon: '-51.2287', address: { city: 'Porto Alegre', municipality: 'Porto Alegre' } }]);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua dos Andradas, 100', cidade: 'Rio Grande/RS' })).resolves.toBeNull();
  });

  it('usa o primeiro resultado que é da cidade pedida, pulando os de outras cidades', async () => {
    responder([
      { lat: '-30.0277', lon: '-51.2287', address: { city: 'Porto Alegre' } },
      { lat: '-32.0299979', lon: '-52.0983585', address: { city: 'Rio Grande' } },
    ]);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua General Osório, 320', cidade: 'Rio Grande/RS' })).resolves.toBeCloseTo(0.42, 1);
  });

  it('Pelotas vem em "municipality" (com city = "Sede") e é aceita, sem diferença de acento', async () => {
    responder([{ lat: '-31.7654', lon: '-52.3376', address: { city: 'Sede', municipality: 'Pelotas' } }]);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua Gonçalves Chaves, 300', cidade: 'Pelotas/RS' })).resolves.not.toBeNull();

    responder([{ lat: '-32.01', lon: '-52.04', address: { town: 'Sao Jose do Norte' } }]);
    await expect(service.calcularDistanciaKm({ endereco: 'Rua A, 10', cidade: 'São José do Norte/RS' })).resolves.not.toBeNull();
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
