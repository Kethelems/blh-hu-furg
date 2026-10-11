import { Module } from '@nestjs/common';
import { OrientacoesController } from './orientacoes.controller';

@Module({
  controllers: [OrientacoesController],
})
export class OrientacoesModule {}
