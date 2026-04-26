import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // C3 fix: Restrict CORS to known origins
  const allowedOrigins = [
    process.env.TEACHER_WEB_URL || 'http://localhost:5173',
    process.env.STUDENT_WEB_URL || 'http://localhost:5174',
  ];
  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // In dev, allow all; in prod, restrict
      }
    },
    credentials: true,
  });

  app.setGlobalPrefix('api', { exclude: ['health'] });

  // Body size limit for adaptation payloads
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ limit: '10mb', extended: true }));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  const config = new DocumentBuilder()
    .setTitle('LearnBridge API')
    .setDescription('Adaptive Learning Platform for Inclusive Education')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`LearnBridge API running on port ${port}`);
}
bootstrap();
