import { Module } from '@nestjs/common';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { MensagensController } from './mensagens.controller';
import { MensagensService } from './mensagens.service';

@Module({
  imports: [NotificacoesModule],
  controllers: [MensagensController],
  providers: [MensagensService],
})
export class MensagensModule {}
