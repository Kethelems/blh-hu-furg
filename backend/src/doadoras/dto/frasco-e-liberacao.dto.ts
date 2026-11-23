import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { IsDataPassada } from '../../common/validators/data.validator';

/** Dia em que a doadora começou a encher o frasco atual (validade de 15 dias do leite). */
export class InicioFrascoDto {
  @ApiProperty({ example: '2026-11-19' })
  @IsDataPassada({ message: 'Informe o dia em que você começou a guardar o leite (hoje ou antes).' })
  data!: string;
}

/** Equipe libera (ou deixa de liberar) kit e coleta com os exames a atualizar. */
export class LiberarColetaDto {
  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se a coleta está liberada (true ou false).' })
  liberada!: boolean;
}
