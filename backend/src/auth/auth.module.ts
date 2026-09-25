import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { DoadorasModule } from '../doadoras/doadoras.module';
import { AuthController, UM_MINUTO } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    DoadorasModule, // o autocadastro usa o DoadorasService para criar a doadora
    // global: true deixa o JwtService disponível para o JwtAuthGuard, que é registrado no
    // AppModule (guard global) e não dentro deste módulo.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          // Expiração obrigatória: um token vazado deixa de valer sozinho. Sem refresh token
          // no MVP, quando expira a pessoa entra de novo.
          expiresIn: config.get<string>('JWT_EXPIRES_IN') ?? '1d',
        } as JwtModuleOptions['signOptions'],
      }),
    }),
    // Limite de tentativas (LimiteTentativasGuard). Padrão: 10 requisições por minuto.
    // O login tem limite próprio, mais rígido (ver @Throttle no AuthController).
    // O contador fica na memória da API e zera se ela reiniciar. Para uma API de instância
    // única, como esta, é suficiente e dispensa um banco extra (Redis), que está fora do escopo.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: UM_MINUTO, limit: 10 }],
      errorMessage: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
