import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { criarValidationPipe } from './common/pipes/validation.pipe';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // O app mobile (Expo) roda em outra origem durante o desenvolvimento.
  app.enableCors();

  // Validação global de DTOs: vale para toda rota criada daqui pra frente.
  app.useGlobalPipes(criarValidationPipe());

  // Fecha a conexão com o banco corretamente quando o processo é encerrado.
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
