import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { criarValidationPipe } from './common/pipes/validation.pipe';
import { cabecalhosDeSeguranca } from './common/seguranca';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Hospedada (Render), a API recebe os pedidos por um proxy. Sem isto, todo mundo teria o IP do
  // proxy e o limite de tentativas de login bloquearia todas as pessoas juntas.
  if (process.env.ATRAS_DE_PROXY === 'true') app.set('trust proxy', 1);

  // CORS: só importa para a versão web (o app do celular não manda origem). Com CORS_ORIGENS
  // (endereços separados por vírgula), só esses sites chamam a API; sem ela, qualquer origem,
  // como no desenvolvimento. O acesso é por token, e não por cookie, então isso é uma camada a mais.
  const origens = process.env.CORS_ORIGENS?.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors(origens?.length ? { origin: origens } : undefined);

  // Cabeçalhos HTTP de segurança (Helmet) em todas as rotas: ver common/seguranca.ts.
  app.use(cabecalhosDeSeguranca());

  app.useGlobalPipes(criarValidationPipe());

  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('API App BLH')
    .setDescription(
      'API do aplicativo de gestão de doações de leite humano do BLH HU-FURG. ' +
        'Erros seguem sempre o formato { statusCode, error, message }.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const documento = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, documento);

  const porta = Number(process.env.PORT ?? 3000);
  await app.listen(porta);
  Logger.log(`API rodando em http://localhost:${porta}`, 'Bootstrap');
  Logger.log(`Swagger em http://localhost:${porta}/docs`, 'Bootstrap');
}

void bootstrap();
