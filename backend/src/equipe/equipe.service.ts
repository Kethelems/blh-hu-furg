import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { CUSTO_BCRYPT } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { CriarAdministradorDto } from './equipe.dto';

const selecao = { id: true, nome: true, email: true, criadoEm: true, profissionalBlh: { select: { cargo: true, matricula: true } } } as const;

/**
 * Contas da equipe (UC22). A primeira vem do seed; a partir dela, a equipe cria outras quando
 * precisa (backup, transição). Sem editar nem desativar: a conta é compartilhada, sem coluna ativo.
 */
@Injectable()
export class EquipeService {
  constructor(private readonly prisma: PrismaService) {}

  async criar(dto: CriarAdministradorDto) {
    const [emailEmUso, matriculaEmUso] = await Promise.all([
      this.prisma.usuario.findUnique({ where: { email: dto.email }, select: { id: true } }),
      dto.matricula ? this.prisma.profissionalBlh.findUnique({ where: { matricula: dto.matricula }, select: { id: true } }) : null,
    ]);
    if (emailEmUso) throw new ConflictException('Este e-mail já tem uma conta no app.');
    if (matriculaEmUso) throw new ConflictException('Esta matrícula já pertence a outra conta da equipe.');

    // A senha nunca é guardada como texto, só o hash (RNF04).
    const senhaHash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);
    const usuario = await this.prisma.usuario.create({
      data: {
        nome: dto.nome,
        email: dto.email,
        senhaHash,
        tipo: 'equipe',
        profissionalBlh: { create: { cargo: dto.cargo ?? null, matricula: dto.matricula ?? null } },
      },
      select: selecao,
    });
    return paraApi(usuario);
  }

  async listar() {
    const contas = await this.prisma.usuario.findMany({ where: { profissionalBlh: { isNot: null } }, select: selecao, orderBy: { id: 'asc' } });
    return contas.map(paraApi);
  }
}

function paraApi({ profissionalBlh, criadoEm, ...usuario }: { id: number; nome: string; email: string; criadoEm: Date; profissionalBlh: { cargo: string | null; matricula: string | null } | null }) {
  return { ...usuario, cargo: profissionalBlh?.cargo ?? null, matricula: profissionalBlh?.matricula ?? null, criadoEm: criadoEm.toISOString() };
}
