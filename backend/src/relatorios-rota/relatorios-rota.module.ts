import { Module } from '@nestjs/common';
import { RelatoriosRotaController } from './relatorios-rota.controller';
import { RelatoriosRotaService } from './relatorios-rota.service';

@Module({
  controllers: [RelatoriosRotaController],
  providers: [RelatoriosRotaService],
})
export class RelatoriosRotaModule {}
