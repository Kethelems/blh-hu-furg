import { Module } from '@nestjs/common';
import { LembretesService } from './lembretes.service';
import { NotificacoesController } from './notificacoes.controller';
import { NotificacoesService } from './notificacoes.service';

@Module({
  controllers: [NotificacoesController],
  providers: [NotificacoesService, LembretesService],
  // O módulo de mensagens usa para avisar a doadora de uma resposta nova.
  exports: [NotificacoesService],
})
export class NotificacoesModule {}
