import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ZodValidationPipe } from 'nestjs-zod';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Wire up Zod globally for request body validation
  app.useGlobalPipes(new ZodValidationPipe());
  
  await app.listen(3000);
}
bootstrap();
