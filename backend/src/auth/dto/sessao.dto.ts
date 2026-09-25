import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StatusAptidao, StatusCadastro } from '@prisma/client';
import { Perfil } from '../../common/decorators/roles.decorator';

/**
 * Formatos de SAÍDA do módulo Auth (documentam o Swagger e tipam o retorno do Service).
 *
 * Escolhemos campo a campo o que sai, em vez de devolver a linha inteira do banco,
 * para que senha_hash nunca vá para o app, nem por descuido num módulo futuro.
 */
export class DadosDoadoraDto {
  @ApiProperty({ example: '52998224725' })
  cpf!: string;

  @ApiPropertyOptional({ example: null, nullable: true, description: 'Nula até a equipe aprovar o cadastro.' })
  matricula!: string | null;

  @ApiProperty({ enum: StatusCadastro, example: 'ativo' })
  statusCadastro!: StatusCadastro;

  @ApiProperty({ enum: StatusAptidao, example: 'pendente' })
  statusAptidao!: StatusAptidao;
}

export class UsuarioAutenticadoDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Maria da Silva' })
  nome!: string;

  @ApiProperty({ example: 'maria@email.com' })
  email!: string;

  @ApiPropertyOptional({ example: '53999998888', nullable: true })
  telefone!: string | null;

  @ApiProperty({ enum: ['doadora', 'equipe'], example: 'doadora' })
  perfil!: Perfil;

  @ApiPropertyOptional({ type: DadosDoadoraDto, nullable: true, description: 'Preenchido só quando o perfil é doadora.' })
  doadora!: DadosDoadoraDto | null;
}

export class SessaoDto {
  @ApiProperty({ description: 'JWT para enviar no header "Authorization: Bearer <token>".' })
  token!: string;

  @ApiProperty({ type: UsuarioAutenticadoDto })
  usuario!: UsuarioAutenticadoDto;
}
