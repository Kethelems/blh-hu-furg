import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { BannerModule } from './banner/banner.module';
import { CertificadosModule } from './certificados/certificados.module';
import { ColetasModule } from './coletas/coletas.module';
import { validarVariaveisDeAmbiente } from './config/env.validation';
import { DoadorasModule } from './doadoras/doadoras.module';
import { DocumentosModule } from './documentos/documentos.module';
import { EquipeModule } from './equipe/equipe.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { RespostaInterceptor } from './common/interceptors/resposta.interceptor';
import { HealthModule } from './health/health.module';
import { IndicadoresModule } from './indicadores/indicadores.module';
import { MensagensModule } from './mensagens/mensagens.module';
import { NotificacoesModule } from './notificacoes/notificacoes.module';
import { OrientacoesModule } from './orientacoes/orientacoes.module';
import { PrismaModule } from './prisma/prisma.module';
import { RelatoriosRotaModule } from './relatorios-rota/relatorios-rota.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarVariaveisDeAmbiente }),
    // Agendador da rotina diária de lembretes (UC13).
    ScheduleModule.forRoot(),
    PrismaModule,
    HealthModule,
    AuthModule,
    DoadorasModule,
    DocumentosModule,
    ColetasModule,
    OrientacoesModule,
    NotificacoesModule,
    MensagensModule,
    IndicadoresModule,
    BannerModule,
    RelatoriosRotaModule,
    CertificadosModule,
    EquipeModule,
  ],
  providers: [
    // Registrados aqui (e não no main.ts) para receberem injeção de dependência.
    // A ordem importa: primeiro a autenticação (401), depois o perfil (403).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: RespostaInterceptor },
  ],
})
export class AppModule {}
