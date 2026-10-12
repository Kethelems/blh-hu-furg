import { Injectable, NotFoundException } from '@nestjs/common';
import { dataParaApi } from '../doadoras/doadora.mapper';
import { hojeNoBlh } from '../common/datas';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Dados do certificado de doadora (UC21): só o que vai no papel. Volume total = soma do volume
 * das coletas de leite realizadas (o mesmo critério dos indicadores). Sem CPF nem saúde.
 */
@Injectable()
export class CertificadosService {
  constructor(private readonly prisma: PrismaService) {}

  async dados(doadoraId: number) {
    const doadora = await this.prisma.doadora.findUnique({
      where: { id: doadoraId },
      select: { matricula: true, usuario: { select: { nome: true } } },
    });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');
    return { nome: doadora.usuario.nome, matricula: doadora.matricula, ...(await this.somarDoacoes(doadoraId)), emitidoEm: dataParaApi(hojeNoBlh()) };
  }

  /** Resumo das doações para a própria doadora (Meu cadastro) e para a equipe. */
  async resumo(doadoraId: number) {
    const existe = await this.prisma.doadora.findUnique({ where: { id: doadoraId }, select: { id: true } });
    if (!existe) throw new NotFoundException('Doadora não encontrada.');
    return this.somarDoacoes(doadoraId);
  }

  /** Coletas de leite realizadas: quantas, volume total e primeira e última data. */
  private async somarDoacoes(doadoraId: number) {
    const filtro = { coleta: { doadoraId, tipo: 'coleta_leite' as const, statusColeta: 'realizada' as const } };
    const [soma, primeira, ultima] = await Promise.all([
      this.prisma.registroColeta.aggregate({ where: filtro, _sum: { volumeMl: true }, _count: { _all: true } }),
      this.prisma.registroColeta.findFirst({ where: filtro, orderBy: { dataRealizada: 'asc' }, select: { dataRealizada: true } }),
      this.prisma.registroColeta.findFirst({ where: filtro, orderBy: { dataRealizada: 'desc' }, select: { dataRealizada: true } }),
    ]);

    const dia = (momento: Date | null | undefined) => (momento ? dataParaApi(hojeNoBlh(momento)) : null);
    return {
      doacoes: soma._count._all,
      volumeTotalMl: Number(soma._sum.volumeMl ?? 0),
      primeiraDoacao: dia(primeira?.dataRealizada),
      ultimaDoacao: dia(ultima?.dataRealizada),
    };
  }
}
