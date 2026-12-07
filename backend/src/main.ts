import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Enable global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  //Permitir comunicação com o frontend Angular
  app.enableCors({
    origin: configService.get<string>('FRONTEND_URL'),

  });

  const swaggerConfig = new DocumentBuilder()
  .setTitle('NaHora API')
  .setDescription('API para o projeto NaHora')
  .setVersion('1.0')
  .addBearerAuth()
  .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api', app, document);

  // Inicialização do servidor

  const port = configService.get<number>('PORT') ?? 3000;

  await app.listen(port);
}
await bootstrap();