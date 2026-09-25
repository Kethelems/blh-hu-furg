import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global: os módulos de negócio usam o PrismaService sem precisar importar este módulo toda vez.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
