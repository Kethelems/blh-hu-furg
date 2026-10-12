import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicarBannerDto } from './banner.dto';

const selecao = { id: true, texto: true, imagemUrl: true } as const;

/**
 * Banner de campanha (UC20), exibido na Home da doadora. Um banner atual: publicar desativa o
 * anterior, e "remover" só marca ativo = false (o registro não é excluído, como no modelo).
 */
@Injectable()
export class BannerService {
  constructor(private readonly prisma: PrismaService) {}

  /** O banner ativo, ou null. */
  atual() {
    return this.prisma.bannerCampanha.findFirst({ where: { ativo: true }, select: selecao, orderBy: { id: 'desc' } });
  }

  /** Desativar os anteriores e criar o novo na mesma transação: nunca ficam dois ativos. */
  async publicar(dto: PublicarBannerDto) {
    const [, novo] = await this.prisma.$transaction([
      this.prisma.bannerCampanha.updateMany({ where: { ativo: true }, data: { ativo: false } }),
      this.prisma.bannerCampanha.create({ data: { texto: dto.texto, imagemUrl: dto.imagemUrl ?? null, ativo: true }, select: selecao }),
    ]);
    return novo;
  }

  async desativar() {
    const { count } = await this.prisma.bannerCampanha.updateMany({ where: { ativo: true }, data: { ativo: false } });
    return { desativados: count };
  }
}
