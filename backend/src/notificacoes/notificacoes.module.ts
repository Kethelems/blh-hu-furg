import { Module } from '@nestjs/common';
import { LembretesService } from './lembretes.service';
import { ValidadeLeiteService } from './validade-leite.service';
import { VencimentoExamesService } from './vencimento-exames.service';
import { NotificacoesController } from './notificacoes.controller';
import { NotificacoesService } from './notificacoes.service';

@Module({
  controllers: [NotificacoesController],
  providers: [NotificacoesService, LembretesService, VencimentoExamesService, ValidadeLeiteService],
  // O módulo de mensagens usa para avisar a doadora de uma resposta nova.
  exports: [NotificacoesService],
})
export class NotificacoesModule {}
