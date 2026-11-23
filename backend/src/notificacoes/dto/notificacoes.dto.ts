import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoNotificacao } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { MAIOR_INTEIRO_DO_BANCO } from '../../common/limites';
import { PaginacaoDto } from '../../common/dto/paginacao.dto';
import { IsDataValida } from '../../common/validators/data.validator';
import { textoOpcional } from '../../common/validators/transformacoes';

const TIPOS = Object.values(TipoNotificacao);

/** Filtros da lista de notificações. "tipo" só aceita os valores do enum fechado do banco. */
export class ListarNotificacoesDto extends PaginacaoDto {
  @ApiPropertyOptional({ enum: TipoNotificacao })
  @IsOptional()
  @IsEnum(TipoNotificacao, { message: `Tipo de notificação inválido. Use um destes: ${TIPOS.join(', ')}.` })
  tipo?: TipoNotificacao;

  @ApiPropertyOptional({ description: 'false = só as não lidas (o total serve de contador no app).' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'Filtro "lida" inválido. Use true ou false.' })
  lida?: boolean;

  @ApiPropertyOptional({ description: 'Só para a equipe: notificações de uma doadora.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Doadora inválida.' })
  @Min(1, { message: 'Doadora inválida.' })
  @Max(MAIOR_INTEIRO_DO_BANCO, { message: 'Doadora inválida.' })
  doadoraId?: number;
}

/** Grupos que recebem o aviso da equipe (RF18/UC13). */
export const GRUPOS_AVISO = ['aptas', 'coleta_no_dia'] as const;
export type GrupoAviso = (typeof GRUPOS_AVISO)[number];

/** Aviso manual da equipe para um grupo de doadoras (tipo "manual", com enviada_por). */
export class EnviarAvisoDto {
  @ApiProperty({ enum: GRUPOS_AVISO, description: 'aptas = todas as doadoras aptas e ativas; coleta_no_dia = quem tem coleta agendada na data.' })
  @IsIn(GRUPOS_AVISO, { message: 'Grupo inválido. Use aptas ou coleta_no_dia.' })
  grupo!: GrupoAviso;

  @ApiPropertyOptional({ example: '2026-10-16', description: 'AAAA-MM-DD. Obrigatória no grupo coleta_no_dia.' })
  @ValidateIf((dto: EnviarAvisoDto) => dto.grupo === 'coleta_no_dia' || dto.data !== undefined)
  @IsDataValida({ message: 'Informe a data das coletas.' })
  data?: string;

  @ApiPropertyOptional({ example: 'Centro', description: 'Opcional: só as doadoras deste bairro.' })
  @IsOptional()
  @Transform(textoOpcional)
  @IsString({ message: 'Bairro inválido.' })
  @MaxLength(100, { message: 'O bairro deve ter no máximo 100 caracteres.' })
  bairro?: string | null;

  @ApiProperty({ example: 'A rota de amanhã vai atrasar cerca de uma hora.', maxLength: 1000 })
  @Transform(textoOpcional)
  @MaxLength(1000, { message: 'O aviso deve ter no máximo 1000 caracteres.' })
  @IsString({ message: 'Escreva o aviso antes de enviar.' })
  mensagem!: string;
}
