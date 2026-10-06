import { IntersectionType, PartialType } from '@nestjs/swagger';
import { DadosCadastraisDto, IdentificacaoDto } from './ficha.dto';

/**
 * Edição do cadastro: todos os campos opcionais, só muda o que vier. Matrícula, status,
 * distância, saúde e bebês ficam fora porque têm fluxos ou rotas próprias.
 */
export class AtualizarDoadoraDto extends PartialType(IntersectionType(IdentificacaoDto, DadosCadastraisDto)) {}
