import { LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupOpenApi } from './openapi';

function nestLogLevels(): LogLevel[] {
  const v = process.env.LOG_LEVEL?.toLowerCase();
  if (v === 'debug' || v === 'verbose') {
    return ['error', 'warn', 'log', 'debug', 'verbose'];
  }
  return ['error', 'warn', 'log'];
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: nestLogLevels(),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  setupOpenApi(app);

  await app.listen(3000);
}
bootstrap();
