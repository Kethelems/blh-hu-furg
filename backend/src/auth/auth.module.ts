import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { DoadorasModule } from '../doadoras/doadoras.module';
import { AuthController, UM_MINUTO } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleService } from './google.service';
import { LIMITE_POR_CONTA, LIMITE_POR_IP } from './limite-tentativas.guard';

@Module({
  imports: [
    DoadorasModule, // o autocadastro usa o DoadorasService
    // global: o JwtAuthGuard (registrado no AppModule) também usa o JwtService.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          // O token expira; sem refresh token no MVP, depois disso a pessoa entra de novo.
          expiresIn: config.get<string>('JWT_EXPIRES_IN') ?? '1d',
        } as JwtModuleOptions['signOptions'],
      }),
    }),
    // Limite de tentativas: 10 por minuto por IP e conta e, somando todas as contas, 30 por minuto
    // por IP. O contador fica na memória da API, o que basta para uma instância única (sem Redis,
    // que está fora do escopo).
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: UM_MINUTO, limit: 10 },
        { name: LIMITE_POR_IP, ttl: UM_MINUTO, limit: 30 },
        // Por conta, sem o IP (decisão da autora em 2026-11-23): 10 a cada 15 minutos, com 15
        // minutos de bloqueio. O primeiro acesso é mais rígido (ver AuthController).
        { name: LIMITE_POR_CONTA, ttl: 15 * UM_MINUTO, limit: 10, blockDuration: 15 * UM_MINUTO },
      ],
      errorMessage: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, GoogleService],
})
export class AuthModule {}
