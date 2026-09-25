import { Module } from '@nestjs/common';
import { DoadorasController } from './doadoras.controller';
import { DoadorasService } from './doadoras.service';
import { GeocodificacaoService } from './geocodificacao.service';

@Module({
  controllers: [DoadorasController],
  providers: [DoadorasService, GeocodificacaoService],
  // Exportado para o AuthModule: o autocadastro usa a mesma criação de doadora.
  exports: [DoadorasService],
})
export class DoadorasModule {}
