import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, StatusAnalise, TipoDocumento } from '@prisma/client';
import { hojeNoBlh } from '../common/datas';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { garantirAcessoProprio } from '../common/permissoes';
import { doadoraParaApi, selecaoDoadora } from '../doadoras/doadora.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { DefinirAptidaoDto } from './dto/documentos.dto';
import { TAMANHO_MAXIMO_BYTES, TipoArquivo, detectarTipoArquivo } from './tipo-arquivo';

const MESES_VALIDADE_EXAMES = 6; // UC09/RF30: exames valem 6 meses a partir da validação

// Dados do documento que podem ser listados. O arquivo (bytea) NÃO entra aqui: só é lido na
// rota de download, para uma listagem não carregar megabytes de exames à toa.
const selecaoDocumento = { id: true, doadoraId: true, tipoDocumento: true, dataEnvio: true, statusAnalise: true } satisfies Prisma.DocumentoExameSelect;

@Injectable()
export class DocumentosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Upload de documento/exame (UC03; ou pela equipe em nome da doadora, UC08/UC15).
   *
   * O arquivo vai direto para a coluna "arquivo" (bytea), decisão consciente do MVP (regra
   * de negócio). Arquivo e registro são gravados no MESMO INSERT: se a gravação falhar, não
   * fica registro "fantasma" sem arquivo, nem arquivo sem registro.
   */
  async enviar(doadoraId: number, tipoDocumento: TipoDocumento, arquivo: Express.Multer.File | undefined, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);

    if (!arquivo || arquivo.size === 0) {
      throw new BadRequestException('Envie um arquivo (foto JPG/PNG ou PDF).');
    }
    // O limite também é aplicado na leitura do upload (multer); aqui fica a garantia no Service.
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new PayloadTooLargeException('O arquivo deve ter no máximo 10 MB.');
    }
    if (!detectarTipoArquivo(arquivo.buffer)) {
      throw new BadRequestException('Formato não aceito. Envie uma foto (JPG ou PNG) ou um PDF.');
    }

    await this.garantirDoadoraExiste(doadoraId);

    const documento = await this.prisma.documentoExame.create({
      // Buffer (multer) → Uint8Array (tipo que o Prisma usa para bytea). Mesmos bytes.
      data: { doadoraId, tipoDocumento, arquivo: new Uint8Array(arquivo.buffer) },
      select: selecaoDocumento,
    });
    return documento;
  }

  /** Lista os documentos da doadora (sem o conteúdo). Lista vazia não é erro. */
  async listar(doadoraId: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);
    await this.garantirDoadoraExiste(doadoraId);
    return this.prisma.documentoExame.findMany({
      where: { doadoraId },
      select: selecaoDocumento,
      orderBy: { dataEnvio: 'desc' },
    });
  }

  /** Conteúdo do arquivo, para download: só a própria doadora ou a equipe. */
  async baixar(documentoId: number, usuario: UsuarioAutenticado): Promise<{ conteudo: Uint8Array; tipo: TipoArquivo; nome: string }> {
    const documento = await this.prisma.documentoExame.findUnique({
      where: { id: documentoId },
      select: { id: true, doadoraId: true, tipoDocumento: true, arquivo: true },
    });
    if (!documento) throw new NotFoundException('Documento não encontrado.');
    this.garantirDonoDoDocumento(documento.doadoraId, usuario);

    // Todo arquivo gravado passou pela checagem de assinatura; se não reconhecer, algo está errado no banco.
    const tipo = detectarTipoArquivo(documento.arquivo);
    if (!tipo) throw new UnprocessableEntityException('Não foi possível abrir este arquivo.');

    return { conteudo: documento.arquivo, tipo, nome: `${documento.tipoDocumento}-${documento.id}.${tipo.extensao}` };
  }

  /** Equipe marca o documento como analisado (ou volta para pendente). Não mexe na aptidão. */
  async analisar(documentoId: number, statusAnalise: StatusAnalise) {
    const existe = await this.prisma.documentoExame.findUnique({ where: { id: documentoId }, select: { id: true } });
    if (!existe) throw new NotFoundException('Documento não encontrado.');
    return this.prisma.documentoExame.update({ where: { id: documentoId }, data: { statusAnalise }, select: selecaoDocumento });
  }

  /**
   * Validar aptidão da doadora (UC09). Muda SÓ statusAptidao, nunca statusCadastro (os dois
   * status são independentes).
   *
   * - apta: exames válidos por 6 meses. Na primeira aprovação, a equipe informa a matrícula
   *   (única) e é gerada a notificação automática "cadastro_aprovado". Numa revalidação, a
   *   matrícula que ela já tem é mantida (regra: a matrícula é preservada).
   * - nao_apta: o motivo é obrigatório e vira MENSAGEM manual da equipe (UC16). Não existe
   *   notificação automática de reprovação (regra: a explicação precisa de texto livre).
   * - pendente: motivo opcional (ex.: documentação incompleta), também como mensagem.
   *
   * Tudo numa transação: se a mensagem ou a notificação falhar, a aptidão não muda.
   */
  async definirAptidao(doadoraId: number, dto: DefinirAptidaoDto, equipe: UsuarioAutenticado) {
    const doadora = await this.prisma.doadora.findUnique({ where: { id: doadoraId }, select: { id: true, matricula: true } });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');

    if (dto.statusAptidao !== 'apta' && dto.matricula) {
      throw new BadRequestException('A matrícula só é informada na aprovação (apta).');
    }
    if (dto.statusAptidao === 'nao_apta' && !dto.motivo) {
      throw new BadRequestException('Explique o motivo: ele é enviado à doadora como mensagem para orientar o que precisa ser corrigido.');
    }

    const dados: Prisma.DoadoraUpdateInput = { statusAptidao: dto.statusAptidao };
    let primeiraAprovacao = false;

    if (dto.statusAptidao === 'apta') {
      dados.dataValidadeExames = daquiAMeses(MESES_VALIDADE_EXAMES);

      if (doadora.matricula === null) {
        if (!dto.matricula) {
          throw new BadRequestException('Informe a matrícula para aprovar o cadastro.');
        }
        await this.garantirMatriculaLivre(dto.matricula);
        dados.matricula = dto.matricula;
        primeiraAprovacao = true;
      } else if (dto.matricula && dto.matricula !== doadora.matricula) {
        // Regra de negócio: a matrícula é preservada (inclusive após arquivar e reativar).
        throw new UnprocessableEntityException(`Esta doadora já tem a matrícula ${doadora.matricula}, que é mantida.`);
      }
    }

    const operacoes: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.doadora.update({ where: { id: doadoraId }, data: dados, select: selecaoDoadora }),
    ];
    if (dto.motivo && dto.statusAptidao !== 'apta') {
      operacoes.push(
        this.prisma.mensagem.create({
          data: { doadoraId, profissionalBlhId: equipe.id, remetente: 'equipe', conteudo: dto.motivo },
        }),
      );
    }
    if (primeiraAprovacao) {
      operacoes.push(
        this.prisma.notificacao.create({
          data: {
            doadoraId,
            tipo: 'cadastro_aprovado',
            mensagem: `Seu cadastro foi aprovado! Sua matrícula no BLH é ${dto.matricula}. Em breve a equipe entra em contato para a entrega do kit de coleta.`,
            // enviadaPor fica null: notificação automática (regra de negócio).
          },
        }),
      );
    }

    const [atualizada] = await this.prisma.$transaction(operacoes);
    return doadoraParaApi(atualizada as Prisma.DoadoraGetPayload<{ select: typeof selecaoDoadora }>);
  }

  // ---------------------------------------------------------------------------

  /** Para documentos, o dono só é conhecido depois de buscar o registro. */
  private garantirDonoDoDocumento(doadoraId: number, usuario: UsuarioAutenticado): void {
    if (usuario.perfil === 'doadora' && usuario.id !== doadoraId) {
      throw new ForbiddenException('Você só pode acessar os seus próprios documentos.');
    }
  }

  private async garantirDoadoraExiste(id: number): Promise<void> {
    const doadora = await this.prisma.doadora.findUnique({ where: { id }, select: { id: true } });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');
  }

  private async garantirMatriculaLivre(matricula: string): Promise<void> {
    const emUso = await this.prisma.doadora.findUnique({ where: { matricula }, select: { id: true } });
    if (emUso) throw new ConflictException('Esta matrícula já pertence a outra doadora.');
  }
}

/**
 * Data (sem hora) daqui a N meses, para a coluna date.
 * Se o dia não existir no mês de destino (31/08 + 6 meses = "31/02"), usa o último dia do mês.
 * Sem isso, o JavaScript "empurraria" a data para 03/03, e os exames ganhariam dias a mais.
 */
export function daquiAMeses(meses: number, hoje = hojeNoBlh()): Date {
  const ano = hoje.getUTCFullYear();
  const mes = hoje.getUTCMonth() + meses;
  const ultimoDiaDoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(hoje.getUTCDate(), ultimoDiaDoMes)));
}
