import { IntersectionType, PartialType } from '@nestjs/swagger';
import { DadosCadastraisDto, IdentificacaoDto } from './ficha.dto';

/**
 * PATCH /doadoras/:id: todos os campos da ficha ficam opcionais e só muda o que for enviado.
 *
 * Fora daqui, de propósito:
 * - matricula, statusAptidao, statusCadastro: têm fluxos próprios (aprovação, arquivar, reativar);
 * - distanciaKmBlh: é calculada pelo sistema quando o endereço muda, nunca digitada;
 * - historicoSaude e lactentes: têm rotas próprias (dado de saúde fica isolado).
 * Como o ValidationPipe usa forbidNonWhitelisted, enviar qualquer um deles responde 400.
 *
 * O que só a equipe pode mudar (CPF e data de nascimento) é conferido no DoadorasService,
 * porque depende de QUEM está editando, e não do formato do dado.
 */
export class AtualizarDoadoraDto extends PartialType(IntersectionType(IdentificacaoDto, DadosCadastraisDto)) {}
