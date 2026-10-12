import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dataParaApi, dataParaBanco, decimalParaApi } from '../doadoras/doadora.mapper';
import { somarDias } from '../common/datas';
import { PrismaService } from '../prisma/prisma.service';
import { CriarRelatorioRotaDto, ListarRelatoriosRotaDto } from './relatorios-rota.dto';

const selecao = {
  id: true,
  data: true,
  placaVeiculo: true,
  profissional1: true,
  profissional2: true,
  kmInicial: true,
  kmFinal: true,
  horaSaida: true,
  horaRetorno: true,
  temperaturaSaidaVeiculo: true,
  temperaturaChegadaVeiculo: true,
  totalVisitasEfetuadas: true,
  volumeTotalLeiteMl: true,
  observacoes: true,
  caixasTermicas: { select: { numero: true, temperaturaSaida: true, temperaturaChegada: true }, orderBy: { numero: 'asc' } },
} satisfies Prisma.RelatorioRotaSelect;
type RelatorioDoBanco = Prisma.RelatorioRotaGetPayload<{ select: typeof selecao }>;

/** Colunas "time": o Prisma usa Date com dia fixo; aqui só importa HH:MM. */
const horaParaBanco = (hora: string | null | undefined) => (hora ? new Date(`1970-01-01T${hora}:00Z`) : null);
const horaParaApi = (hora: Date | null) => (hora ? hora.toISOString().slice(11, 16) : null);

function relatorioParaApi(r: RelatorioDoBanco) {
  return {
    ...r,
    data: dataParaApi(r.data),
    horaSaida: horaParaApi(r.horaSaida),
    horaRetorno: horaParaApi(r.horaRetorno),
    temperaturaSaidaVeiculo: decimalParaApi(r.temperaturaSaidaVeiculo),
    temperaturaChegadaVeiculo: decimalParaApi(r.temperaturaChegadaVeiculo),
    volumeTotalLeiteMl: decimalParaApi(r.volumeTotalLeiteMl),
    kmRodados: r.kmInicial !== null && r.kmFinal !== null ? r.kmFinal - r.kmInicial : null,
    caixasTermicas: r.caixasTermicas.map((c) => ({ numero: c.numero, temperaturaSaida: decimalParaApi(c.temperaturaSaida), temperaturaChegada: decimalParaApi(c.temperaturaChegada) })),
  };
}

/**
 * Relatório da rota (UC18): dados do veículo e do trajeto no fim da rota, separados dos
 * registros de cada coleta (no modelo, relatorio_rota não tem chave para coleta).
 */
@Injectable()
export class RelatoriosRotaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Para preencher o formulário: visitas em casa realizadas no dia e o volume de leite delas. */
  async sugestao(data: string) {
    const registros = await this.prisma.registroColeta.findMany({
      where: {
        // Data da coleta ao meio-dia de Rio Grande (como é gravada): basta o intervalo do dia.
        dataRealizada: { gte: new Date(`${data}T00:00:00-03:00`), lt: new Date(`${dataParaApi(somarDias(dataParaBanco(data)!, 1))}T00:00:00-03:00`) },
        coleta: { statusColeta: 'realizada', localColeta: 'domiciliar' },
      },
      select: { volumeMl: true },
    });
    const volume = registros.reduce((soma, r) => soma + Number(r.volumeMl ?? 0), 0);
    return { data, totalVisitasEfetuadas: registros.length, volumeTotalLeiteMl: Math.round(volume * 10) / 10 };
  }

  async criar(dto: CriarRelatorioRotaDto) {
    if (dto.kmInicial != null && dto.kmFinal != null && dto.kmFinal < dto.kmInicial) {
      throw new BadRequestException('A quilometragem final não pode ser menor que a inicial.');
    }
    // HH:MM com dois dígitos: a ordem alfabética é a ordem das horas.
    if (dto.horaSaida && dto.horaRetorno && dto.horaRetorno < dto.horaSaida) {
      throw new BadRequestException('A hora de retorno não pode ser antes da hora de saída.');
    }

    // Relatório e caixas numa operação só (create aninhado): não sobra relatório sem as caixas.
    const relatorio = await this.prisma.relatorioRota.create({
      data: {
        data: dataParaBanco(dto.data)!,
        placaVeiculo: dto.placaVeiculo ?? null,
        profissional1: dto.profissional1,
        profissional2: dto.profissional2 ?? null,
        kmInicial: dto.kmInicial ?? null,
        kmFinal: dto.kmFinal ?? null,
        horaSaida: horaParaBanco(dto.horaSaida),
        horaRetorno: horaParaBanco(dto.horaRetorno),
        temperaturaSaidaVeiculo: dto.temperaturaSaidaVeiculo ?? null,
        temperaturaChegadaVeiculo: dto.temperaturaChegadaVeiculo ?? null,
        totalVisitasEfetuadas: dto.totalVisitasEfetuadas ?? null,
        volumeTotalLeiteMl: dto.volumeTotalLeiteMl ?? null,
        observacoes: dto.observacoes ?? null,
        caixasTermicas: dto.caixas?.length
          ? { create: dto.caixas.map((c) => ({ numero: c.numero ?? null, temperaturaSaida: c.temperaturaSaida ?? null, temperaturaChegada: c.temperaturaChegada ?? null })) }
          : undefined,
      },
      select: selecao,
    });
    return relatorioParaApi(relatorio);
  }

  async listar(filtros: ListarRelatoriosRotaDto) {
    const [itens, total] = await Promise.all([
      this.prisma.relatorioRota.findMany({ select: selecao, orderBy: [{ data: 'desc' }, { id: 'desc' }], skip: (filtros.page - 1) * filtros.pageSize, take: filtros.pageSize }),
      this.prisma.relatorioRota.count(),
    ]);
    return { itens: itens.map(relatorioParaApi), total };
  }

  async buscar(id: number) {
    const relatorio = await this.prisma.relatorioRota.findUnique({ where: { id }, select: selecao });
    if (!relatorio) throw new NotFoundException('Relatório da rota não encontrado.');
    return relatorioParaApi(relatorio);
  }
}
