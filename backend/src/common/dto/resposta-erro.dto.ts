import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Formato único de erro da API (documentado no Swagger para todas as rotas). */
export class RespostaErro {
  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({ example: 'NOT_FOUND' })
  error!: string;

  @ApiProperty({ example: 'Doadora não encontrada.' })
  message!: string;

  @ApiPropertyOptional({ example: 'CADASTRO_INATIVO', description: 'Só em erros que o app precisa reconhecer sem ler o texto.' })
  codigo?: string;
}
