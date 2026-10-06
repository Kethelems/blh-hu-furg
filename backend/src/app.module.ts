import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { ColetasModule } from './coletas/coletas.module';
import { validarVariaveisDeAmbiente } from './config/env.validation';
import { DoadorasModule } from './doadoras/doadoras.module';
import { DocumentosModule } from './documentos/documentos.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { RespostaInterceptor } from './common/interceptors/resposta.interceptor';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarVariaveisDeAmbiente }),
    PrismaModule,
    HealthModule,
    AuthModule,
    DoadorasModule,
    DocumentosModule,
    ColetasModule,
  ],
  providers: [
    // Registrados via APP_* (e não em main.ts) para participarem da injeção de dependência
    // (o JwtAuthGuard e o RolesGuard precisam do Reflector).
    // Ordem dos guards importa: primeiro "quem é você?" (401), depois "você pode?" (403).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: RespostaInterceptor },
  ],
})
export class AppModule {}
