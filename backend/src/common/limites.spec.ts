import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListarColetasDto } from '../coletas/dto/coletas.dto';
import { AtualizarDoadoraDto } from '../doadoras/dto/atualizar-doadora.dto';
import { CriarRelatorioRotaDto } from '../relatorios-rota/relatorios-rota.dto';
import { MAIOR_INTEIRO_DO_BANCO } from './limites';
import { IdPipe } from './pipes/id.pipe';

/** Mensagens de validação de um DTO, como o ValidationPipe global faria. */
async function errosDe<T extends object>(classe: new () => T, dados: object): Promise<string[]> {
  const erros = await validate(plainToInstance(classe, dados), { whitelist: true });
  return erros.flatMap((e) => Object.values(e.constraints ?? {}));
}

/**
 * Entradas fora do limite viram 400 com mensagem, e não 500 (auditoria, 2026-11-23): um número
 * maior que a coluna "Int" do banco fazia a consulta falhar com "erro inesperado".
 */
describe('limites de entrada', () => {
  describe('IdPipe (":id" da URL)', () => {
    it.each(['1', '42', String(MAIOR_INTEIRO_DO_BANCO)])('aceita %s', (valor) => {
      expect(IdPipe.transform(valor, { type: 'param' })).toBe(Number(valor));
    });

    it.each(['0', '-3', 'abc', '1.5', '99999999999', String(MAIOR_INTEIRO_DO_BANCO + 1)])('400 para "%s"', (valor) => {
      expect(() => IdPipe.transform(valor, { type: 'param' })).toThrow(new BadRequestException('Identificador inválido na URL.'));
    });
  });

  it('filtro doadoraId gigante é recusado na validação', async () => {
    expect(await errosDe(ListarColetasDto, { doadoraId: '99999999999' })).toContain('Doadora inválida.');
  });

  it('quilometragem gigante no relatório da rota é recusada', async () => {
    const erros = await errosDe(CriarRelatorioRotaDto, { data: '2026-11-20', profissional1: 'Ana', kmInicial: 99999999999 });
    expect(erros).toContain('Quilometragem inicial inválida.');
  });

  describe('cidade da doadora (decisão da autora em 2026-11-23)', () => {
    it.each(['Rio Grande/RS', 'Pelotas/RS', 'São José do Norte/RS'])('aceita %s', async (cidade) => {
      expect(await errosDe(AtualizarDoadoraDto, { cidade })).toEqual([]);
    });

    it('recusa cidade que o BLH não atende', async () => {
      const erros = await errosDe(AtualizarDoadoraDto, { cidade: 'Porto Alegre/RS' });
      expect(erros).toEqual(['O BLH atende doadoras de Rio Grande, Pelotas e São José do Norte. Escolha uma dessas cidades.']);
    });
  });
});
