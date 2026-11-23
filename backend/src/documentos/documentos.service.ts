import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, StatusAnalise, TipoDocumento } from '@prisma/client';
import { hojeNoBlh, somarDias } from '../common/datas';
import { UsuarioAutenticado } from '../common/guards/usuario-autenticado';
import { garantirAcessoProprio, garantirDoadoraExiste } from '../common/permissoes';
import { doadoraParaApi, selecaoDoadora } from '../doadoras/doadora.mapper';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { PrismaService } from '../prisma/prisma.service';
import { DefinirAptidaoDto } from './dto/documentos.dto';
import { TAMANHO_MAXIMO_BYTES, TipoArquivo, detectarTipoArquivo } from './tipo-arquivo';

const MESES_VALIDADE_EXAMES = 6; // UC09/RF30: validade dos exames

// Campos da listagem. O arquivo (bytea) fica de fora e só é lido no download.
const selecaoDocumento = { id: true, doadoraId: true, tipoDocumento: true, dataEnvio: true, statusAnalise: true } satisfies Prisma.DocumentoExameSelect;

@Injectable()
export class DocumentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  /**
   * UC03: envio de documento ou exame (também pela equipe, em nome da doadora). O arquivo vai
   * para a coluna bytea (decisão do MVP), no mesmo INSERT do registro.
   */
  async enviar(doadoraId: number, tipoDocumento: TipoDocumento, arquivo: Express.Multer.File | undefined, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);

    if (!arquivo || arquivo.size === 0) {
      throw new BadRequestException('Envie um arquivo (foto JPG/PNG ou PDF).');
    }
    // O multer já limita o tamanho na leitura; esta é a garantia no Service.
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new PayloadTooLargeException('O arquivo deve ter no máximo 10 MB.');
    }
    if (!detectarTipoArquivo(arquivo.buffer)) {
      throw new BadRequestException('Formato não aceito. Envie uma foto (JPG ou PNG) ou um PDF.');
    }

    await garantirDoadoraExiste(this.prisma, doadoraId);

    const documento = await this.prisma.documentoExame.create({
      // O Prisma espera Uint8Array para bytea.
      data: { doadoraId, tipoDocumento, arquivo: new Uint8Array(arquivo.buffer) },
      select: selecaoDocumento,
    });
    return documento;
  }

  /** Documentos da doadora, sem o conteúdo dos arquivos. */
  async listar(doadoraId: number, usuario: UsuarioAutenticado) {
    garantirAcessoProprio(doadoraId, usuario);
    await garantirDoadoraExiste(this.prisma, doadoraId);
    return this.prisma.documentoExame.findMany({
      where: { doadoraId },
      select: selecaoDocumento,
      orderBy: { dataEnvio: 'desc' },
    });
  }

  /** Download do arquivo: só a própria doadora ou a equipe. */
  async baixar(documentoId: number, usuario: UsuarioAutenticado): Promise<{ conteudo: Uint8Array; tipo: TipoArquivo; nome: string }> {
    const documento = await this.prisma.documentoExame.findUnique({
      where: { id: documentoId },
      select: { id: true, doadoraId: true, tipoDocumento: true, arquivo: true },
    });
    if (!documento) throw new NotFoundException('Documento não encontrado.');
    garantirAcessoProprio(documento.doadoraId, usuario, 'Você só pode acessar os seus próprios documentos.');

    // Todo arquivo foi conferido no envio; se não for reconhecido agora, o dado está corrompido.
    const tipo = detectarTipoArquivo(documento.arquivo);
    if (!tipo) throw new UnprocessableEntityException('Não foi possível abrir este arquivo.');

    return { conteudo: documento.arquivo, tipo, nome: `${documento.tipoDocumento}-${documento.id}.${tipo.extensao}` };
  }

  /** A equipe marca o documento como analisado ou pendente. Não altera a aptidão. */
  async analisar(documentoId: number, statusAnalise: StatusAnalise) {
    const existe = await this.prisma.documentoExame.findUnique({ where: { id: documentoId }, select: { id: true } });
    if (!existe) throw new NotFoundException('Documento não encontrado.');
    return this.prisma.documentoExame.update({ where: { id: documentoId }, data: { statusAnalise }, select: selecaoDocumento });
  }

  /**
   * UC09: define a aptidão. Altera só o statusAptidao (independente do statusCadastro).
   * Apta: exames valem 6 meses; na primeira aprovação a equipe informa a matrícula e é gerada
   * a notificação "cadastro_aprovado". Não apta: o motivo vira mensagem manual da equipe (UC16),
   * nunca notificação automática. Tudo numa transação.
   */
  async definirAptidao(doadoraId: number, dto: DefinirAptidaoDto, equipe: UsuarioAutenticado) {
    const doadora = await this.prisma.doadora.findUnique({
      where: { id: doadoraId },
      select: { id: true, matricula: true, statusCadastro: true, statusAptidao: true, dataValidadeExames: true },
    });
    if (!doadora) throw new NotFoundException('Doadora não encontrada.');
    // Decisão da autora em 2026-11-23: cadastro arquivado não recebe aptidão; reativa antes.
    if (doadora.statusCadastro === 'arquivado') {
      throw new UnprocessableEntityException('O cadastro desta doadora está arquivado. Reative o cadastro antes de definir a aptidão.');
    }

    if (dto.statusAptidao !== 'apta' && dto.matricula) {
      throw new BadRequestException('A matrícula só é informada na aprovação (apta).');
    }
    if (dto.statusAptidao === 'nao_apta' && !dto.motivo) {
      throw new BadRequestException('Explique o motivo: ele é enviado à doadora como mensagem para orientar o que precisa ser corrigido.');
    }

    const dados: Prisma.DoadoraUpdateInput = { statusAptidao: dto.statusAptidao };
    // Aptidão definida: a liberação com exames a atualizar deixa de valer (decisão de 2026-11-19).
    if (dto.statusAptidao !== 'pendente') dados.coletaComExamesAAtualizar = false;
    let primeiraAprovacao = false;

    if (dto.statusAptidao === 'apta' && (await this.renovaValidade(doadora))) {
      dados.dataValidadeExames = daquiAMeses(MESES_VALIDADE_EXAMES);
    }
    if (dto.statusAptidao === 'apta') {

      if (doadora.matricula === null) {
        if (!dto.matricula) {
          throw new BadRequestException('Informe a matrícula para aprovar o cadastro.');
        }
        await this.garantirMatriculaLivre(dto.matricula);
        dados.matricula = dto.matricula;
        primeiraAprovacao = true;
      } else if (dto.matricula && dto.matricula !== doadora.matricula) {
        // Regra: a matrícula é mantida, inclusive depois de arquivar e reativar.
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
        this.notificacoes.notificar(doadoraId, 'cadastro_aprovado', `Seu cadastro foi aprovado! Sua matrícula no BLH é ${dto.matricula}. Em breve a equipe entra em contato para a entrega do kit de coleta.`),
      );
    }

    const [atualizada] = await this.prisma.$transaction(operacoes);
    return doadoraParaApi(atualizada as Prisma.DoadoraGetPayload<{ select: typeof selecaoDoadora }>);
  }

  // ---------------------------------------------------------------------------

  /**
   * Salvar "apta" renova os 6 meses dos exames (RF30) quando a doadora ainda não estava apta ou
   * quando enviou documento depois da última validação. Confirmar "apta" de novo, sem exame novo,
   * mantém a data (decisão da autora em 2026-11-23): senão a validade cresceria sem exame algum.
   */
  private async renovaValidade(doadora: { id: number; statusAptidao: string; dataValidadeExames: Date | null }): Promise<boolean> {
    if (doadora.statusAptidao !== 'apta' || !doadora.dataValidadeExames) return true;
    // Dia da última validação = validade - 6 meses. Conta só documento de um dia POSTERIOR: os
    // documentos que levaram à validação costumam ser enviados no mesmo dia da aprovação.
    const ultimaValidacao = daquiAMeses(-MESES_VALIDADE_EXAMES, doadora.dataValidadeExames);
    const diaSeguinteNoBlh = new Date(somarDias(ultimaValidacao, 1).getTime() + 3 * 60 * 60 * 1000);
    const documentoNovo = await this.prisma.documentoExame.findFirst({
      where: { doadoraId: doadora.id, dataEnvio: { gte: diaSeguinteNoBlh } },
      select: { id: true },
    });
    return documentoNovo !== null;
  }

  private async garantirMatriculaLivre(matricula: string): Promise<void> {
    const emUso = await this.prisma.doadora.findUnique({ where: { matricula }, select: { id: true } });
    if (emUso) throw new ConflictException('Esta matrícula já pertence a outra doadora.');
  }
}

/**
 * Data daqui a N meses. Se o dia não existir no mês de destino (31/08 + 6 meses), usa o último
 * dia do mês, em vez de deixar o JavaScript passar para março.
 */
export function daquiAMeses(meses: number, hoje = hojeNoBlh()): Date {
  const ano = hoje.getUTCFullYear();
  const mes = hoje.getUTCMonth() + meses;
  const ultimoDiaDoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(hoje.getUTCDate(), ultimoDiaDoMes)));
}
