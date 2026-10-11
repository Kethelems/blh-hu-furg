import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StatusAptidao, StatusCadastro } from '@prisma/client';
import { Perfil } from '../../common/decorators/roles.decorator';

/** Respostas do módulo Auth. Os campos são listados um a um para o senha_hash nunca sair. */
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

/**
 * Resposta do login com Google (RF27). Com cadastro: abre a sessão (token e usuário). Sem
 * cadastro: devolve nome e e-mail da conta Google para o app abrir o cadastro já preenchido.
 */
export class RespostaGoogleDto {
  @ApiProperty({ description: 'true = esse e-mail ainda não tem cadastro: o app abre o cadastro.' })
  novoCadastro!: boolean;

  @ApiPropertyOptional({ description: 'Só quando novoCadastro = false.' })
  token?: string;

  @ApiPropertyOptional({ type: UsuarioAutenticadoDto, description: 'Só quando novoCadastro = false.' })
  usuario?: UsuarioAutenticadoDto;

  @ApiPropertyOptional({ example: 'Maria da Silva', description: 'Só quando novoCadastro = true.' })
  nome?: string;

  @ApiPropertyOptional({ example: 'maria@gmail.com', description: 'Só quando novoCadastro = true.' })
  email?: string;
}
