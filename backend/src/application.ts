import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { serveFrontend } from './frontend.js';
import { ErrorFilter, validationPipe } from './common/errors.js';
import { APP_NAME, type Settings } from './config/settings.js';

export async function createApplication(settings: Settings, frontendRoot?: string) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.configure(settings), {
    abortOnError: false, bodyParser: false, logger: false,
  });
  app.use(helmet({
    contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } },
    strictTransportSecurity: false,
  }));
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-GradeFlow-Version', settings.version);
    next();
  });
  // Simulation isolée de panne HTTP 503 préservant les sondes et l'endpoint de version.
  if (settings.version === 'v2.0.1-demo-faulty') {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (['/health/live', '/health/ready', '/api/v1/version'].includes(req.path)) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({ statusCode: 503, message: 'GradeFlow temporairement indisponible (simulation HTTP 503)' });
    });
  }
  if (settings.frontend) serveFrontend(app, frontendRoot);
  app.useBodyParser('json', {
    limit: '128kb',
    inflate: false,
    // Ces clés seraient sinon supprimées avant la validation des DTO.
    reviver(key: string, value: unknown) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) {
        throw new SyntaxError('Clé JSON interdite.');
      }
      return value;
    },
  });
  app.useGlobalPipes(validationPipe());
  app.useGlobalFilters(new ErrorFilter());
  if (settings.swagger) {
    const info = new DocumentBuilder()
      .setTitle(APP_NAME)
      .setVersion('1')
      .setDescription('Calculateur public de moyennes pondérées. Notes et coefficients sous forme de chaînes décimales. Le résultat est indicatif. Le barème est chargé au démarrage.')
      .build();
    const document = SwaggerModule.createDocument(app, info);
    SwaggerModule.setup('api/docs', app, document, { raw: ['json'], swaggerOptions: { validatorUrl: null } });
  }
  return app;
}
