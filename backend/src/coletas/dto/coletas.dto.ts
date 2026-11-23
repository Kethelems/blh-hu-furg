import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginacaoDto } from '../../common/dto/paginacao.dto';
import { Freezer, Gaveta, LocalColeta, Periodo, ResultadoLab, StatusColeta, StatusConformidade, TipoColeta, TipoFrasco } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { IsDataPassada, IsDataValida } from '../../common/validators/data.validator';
import { MAIOR_INTEIRO_DO_BANCO } from '../../common/limites';
import { textoOpcional } from '../../common/validators/transformacoes';
import { CHAVES_POSTOS, Posto } from '../rotas';

const MAXIMO_FRASCOS = 12; // limite do contador do protótipo
const MAXIMO_VOLUME_ML = 99999.9; // coluna decimal(6,1)

const MENSAGEM_POSTO = `Posto inválido. Use ${CHAVES_POSTOS.join(', ')}.`;

/** Observações opcionais (texto livre de até 500 caracteres), usadas em vários DTOs. */
const Observacoes = () =>
  applyDecorators(
    ApiPropertyOptional({ maxLength: 500 }),
    IsOptional(),
    Transform(textoOpcional),
    IsString({ message: 'Observações inválidas.' }),
    MaxLength(500, { message: 'As observações devem ter no máximo 500 caracteres.' }),
  );

/**
 * Recado da equipe para a doadora ao agendar: vai junto na notificação de confirmação. Não é
 * gravado na coleta, para não apagar a observação que a doadora escreveu no pedido.
 */
const Recado = () =>
  applyDecorators(
    ApiPropertyOptional({ maxLength: 300, example: 'Deixe os frascos na caixa térmica.', description: 'Vai junto no aviso de agendamento da doadora.' }),
    IsOptional(),
    Transform(textoOpcional),
    MaxLength(300, { message: 'O recado deve ter no máximo 300 caracteres.' }),
    IsString({ message: 'Recado inválido.' }),
  );

/**
 * Exceção à RN01 (decisão da autora em 2026-11-20): em feriado ou ponto facultativo, a equipe pode
 * agendar em outro dia, informando o motivo. Sem motivo, fora da rota continua sendo 422.
 */
const ForaDaRota = () =>
  applyDecorators(
    ApiPropertyOptional({ maxLength: 200, example: 'Feriado de Natal', description: 'Preencha só para agendar fora da rota do bairro; vai no aviso da doadora.' }),
    IsOptional(),
    Transform(textoOpcional),
    MaxLength(200, { message: 'O motivo deve ter no máximo 200 caracteres.' }),
    IsString({ message: 'Motivo inválido.' }),
  );

/** Local da coleta. O posto só é obrigatório quando o local é "posto". */
class LocalDaColetaDto {
  @ApiProperty({ enum: LocalColeta, example: 'domiciliar' })
  @IsEnum(LocalColeta, { message: 'Local inválido. Use domiciliar ou posto.' })
  localColeta!: LocalColeta;

  @ApiPropertyOptional({ enum: CHAVES_POSTOS, description: 'Obrigatório quando localColeta = posto.' })
  @ValidateIf((dto: LocalDaColetaDto) => dto.localColeta === 'posto' || (dto.postoSelecionado !== undefined && dto.postoSelecionado !== null))
  @IsIn(CHAVES_POSTOS, { message: MENSAGEM_POSTO })
  postoSelecionado?: Posto | null;
}

/** UC04: a doadora informa que tem leite. */
export class SolicitarColetaDto extends LocalDaColetaDto {
  /** Observação da doadora no pedido (ex.: "prefiro que liguem antes"). */
  @Observacoes()
  observacoes?: string | null;

  @ApiProperty({ example: 3, minimum: 1, maximum: MAXIMO_FRASCOS, description: 'Quantos frascos estão prontos (estimativa).' })
  @Type(() => Number)
  @IsInt({ message: 'Informe quantos frascos você tem prontos.' })
  @Min(1, { message: 'Informe pelo menos 1 frasco.' })
  @Max(MAXIMO_FRASCOS, { message: `O máximo é ${MAXIMO_FRASCOS} frascos por coleta.` })
  quantidadeFrascos!: number;
}

/** Data e período. A RN01 é conferida no Service. */
class DataEPeriodoDto extends LocalDaColetaDto {
  @ApiProperty({ example: '2026-10-19', description: 'AAAA-MM-DD' })
  @IsDataValida({ message: 'Informe uma data válida.' })
  dataAgendada!: string;

  @ApiProperty({ enum: Periodo, example: 'tarde' })
  @IsEnum(Periodo, { message: 'Período inválido. Use manha ou tarde.' })
  periodo!: Periodo;
}

/** UC10: visita agendada pela equipe (ex.: entrega do kit). */
export class CriarVisitaDto extends DataEPeriodoDto {
  @ApiProperty({ enum: TipoColeta, example: 'entrega_kit' })
  @IsEnum(TipoColeta, { message: 'Tipo de visita inválido. Use coleta_leite ou entrega_kit.' })
  tipo!: TipoColeta;

  @ApiPropertyOptional({ example: 2, description: 'Só em coleta de leite.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Quantidade de frascos inválida.' })
  @Min(1, { message: 'Informe pelo menos 1 frasco.' })
  @Max(MAXIMO_FRASCOS, { message: `O máximo é ${MAXIMO_FRASCOS} frascos por coleta.` })
  quantidadeFrascos?: number | null;

  @Recado()
  recado?: string | null;

  @ForaDaRota()
  motivoForaDaRota?: string | null;
}

/** Agendar ou remarcar uma coleta existente. */
export class AgendarColetaDto {
  @ApiProperty({ example: '2026-10-19', description: 'AAAA-MM-DD' })
  @IsDataValida({ message: 'Informe uma data válida.' })
  dataAgendada!: string;

  @ApiProperty({ enum: Periodo, example: 'tarde' })
  @IsEnum(Periodo, { message: 'Período inválido. Use manha ou tarde.' })
  periodo!: Periodo;

  @Recado()
  recado?: string | null;

  @ForaDaRota()
  motivoForaDaRota?: string | null;
}

const volume = (campo: string) => ({
  numero: { message: `Informe o ${campo} em ml, com no máximo uma casa decimal.` },
  minimo: { message: `O ${campo} deve ser maior que zero.` },
  maximo: { message: `O ${campo} deve ser no máximo ${MAXIMO_VOLUME_ML} ml.` },
});

/**
 * UC12: registro da coleta. Os campos de leite são opcionais aqui porque dependem do tipo da
 * coleta (conferido no Service). O resultado do laboratório é registrado depois (UC17).
 */
export class RegistrarColetaDto {
  @ApiProperty({ example: '2026-10-19', description: 'Dia em que a coleta de fato aconteceu (pode diferir do agendado).' })
  @IsDataPassada({ message: 'Informe a data da coleta (hoje ou antes).' })
  dataRealizada!: string;

  @ApiPropertyOptional({ example: '2026-10-05', description: 'Data da primeira ordenha guardada no frasco.' })
  @IsOptional()
  @IsDataPassada({ message: 'Informe uma data válida para a primeira ordenha (hoje ou antes).' })
  dataPrimeiraColeta?: string | null;

  @ApiPropertyOptional({ example: 150 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 }, volume('volume').numero)
  @Min(0.1, volume('volume').minimo)
  @Max(MAXIMO_VOLUME_ML, volume('volume').maximo)
  volumeMl?: number | null;

  @ApiPropertyOptional({ example: '42' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Número do frasco inválido.' })
  @MaxLength(20, { message: 'O número do frasco deve ter no máximo 20 caracteres.' })
  numeroFrasco?: string | null;

  @ApiPropertyOptional({ enum: TipoFrasco })
  @IsOptional()
  @IsEnum(TipoFrasco, { message: 'Tipo de frasco inválido. Use vidro_nescafe, pote_maionese ou saco.' })
  tipoFrasco?: TipoFrasco | null;

  @ApiPropertyOptional({ enum: Freezer })
  @IsOptional()
  @IsEnum(Freezer, { message: 'Freezer inválido.' })
  freezer?: Freezer | null;

  @ApiPropertyOptional({ enum: Gaveta })
  @IsOptional()
  @IsEnum(Gaveta, { message: 'Gaveta inválida. Use gaveta1 a gaveta4.' })
  gaveta?: Gaveta | null;

  @ApiPropertyOptional({ example: '7' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Número da caixa inválido.' })
  @MaxLength(20, { message: 'O número da caixa deve ter no máximo 20 caracteres.' })
  numeroCaixa?: string | null;

  @ApiPropertyOptional({ enum: StatusConformidade })
  @IsOptional()
  @IsEnum(StatusConformidade, { message: 'Conformidade inválida. Use conforme ou descartado.' })
  statusConformidade?: StatusConformidade | null;

  @ApiPropertyOptional({ example: 20, description: 'Só quando a conformidade é "descartado".' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 }, volume('volume descartado').numero)
  @Min(0.1, volume('volume descartado').minimo)
  @Max(MAXIMO_VOLUME_ML, volume('volume descartado').maximo)
  volumeDescartadoMl?: number | null;

  @Observacoes()
  observacoes?: string | null;
}

/** UC17: resultado da análise de acidez pós-pasteurização. */
export class ResultadoLaboratorioDto {
  @ApiProperty({ enum: ['aproveitado', 'descartado'] })
  @IsIn(['aproveitado', 'descartado'], { message: 'Resultado inválido. Use aproveitado ou descartado.' })
  resultadoLaboratorio!: 'aproveitado' | 'descartado';

  @ApiProperty({ example: '2026-10-21' })
  @IsDataPassada({ message: 'Informe a data da pasteurização (hoje ou antes).' })
  dataPasteurizacao!: string;
}

/** Filtros da lista de coletas (UC11). */
export class ListarColetasDto extends PaginacaoDto {
  @ApiPropertyOptional({ enum: StatusColeta })
  @IsOptional()
  @IsEnum(StatusColeta, { message: 'Filtro de situação inválido.' })
  statusColeta?: StatusColeta;

  @ApiPropertyOptional({ enum: TipoColeta })
  @IsOptional()
  @IsEnum(TipoColeta, { message: 'Filtro de tipo inválido.' })
  tipo?: TipoColeta;

  @ApiPropertyOptional({ enum: ResultadoLab, description: 'Ex.: aguardando = frascos que esperam a análise do laboratório.' })
  @IsOptional()
  @IsEnum(ResultadoLab, { message: 'Filtro de resultado do laboratório inválido.' })
  resultadoLaboratorio?: ResultadoLab;

  @ApiPropertyOptional({ description: 'Parte do nome do bairro.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Bairro inválido.' })
  @MaxLength(100, { message: 'O bairro deve ter no máximo 100 caracteres.' })
  bairro?: string;

  @ApiPropertyOptional({ description: 'Agendadas a partir deste dia (AAAA-MM-DD).' })
  @IsOptional()
  @IsDataValida({ message: 'Data inicial inválida.' })
  dataInicio?: string;

  @ApiPropertyOptional({ description: 'Agendadas até este dia (AAAA-MM-DD). Igual à inicial = um dia só.' })
  @IsOptional()
  @IsDataValida({ message: 'Data final inválida.' })
  dataFim?: string;

  @ApiPropertyOptional({ description: '(Equipe) Só as coletas desta doadora.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Doadora inválida.' })
  @Min(1, { message: 'Doadora inválida.' })
  @Max(MAIOR_INTEIRO_DO_BANCO, { message: 'Doadora inválida.' })
  doadoraId?: number;
}
