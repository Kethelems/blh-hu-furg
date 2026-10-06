import { Module } from '@nestjs/common';
import { DoadorasController } from './doadoras.controller';
import { DoadorasService } from './doadoras.service';
import { GeocodificacaoService } from './geocodificacao.service';

@Module({
  controllers: [DoadorasController],
  providers: [DoadorasService, GeocodificacaoService],
  // Usado também pelo AuthModule no autocadastro.
  exports: [DoadorasService],
})
export class DoadorasModule {}
