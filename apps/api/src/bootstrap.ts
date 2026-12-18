import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as express from 'express';
import { buildModule } from './app.module';
import { AppConfig, loadConfig } from './config';
import { DbService } from './db/db.service';
import { SeedService } from './seed/seed.service';

export interface BootOptions {
  config?: Partial<AppConfig>;
  /** Use an in-memory database (tests). */
  memory?: boolean;
  logger?: false | ('log' | 'error' | 'warn')[];
}

/** Create the Nest application, run migrations and seed the organization and users. */
export async function createApp(opts: BootOptions = {}): Promise<INestApplication> {
  const config = loadConfig(opts.config);
  const app = await NestFactory.create(buildModule(config), { bodyParser: false, logger: opts.logger ?? ['error', 'warn', 'log'] });
  // the API sits behind the web proxy on the same machine; trust it for the client address
  (app.getHttpAdapter().getInstance() as express.Express).set('trust proxy', 'loopback');
  (app.getHttpAdapter().getInstance() as express.Express).disable('x-powered-by');
  // a recorded voice message arrives as raw audio bytes (capped); every other body is JSON
  app.use('/smart-create/transcribe', express.raw({ type: () => true, limit: '8mb' }));
  // size limits: JSON bodies are capped (abuse prevention)
  app.use(express.json({ limit: config.bodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: config.bodyLimit }));
  app.use((_req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('cache-control', 'no-store');
    next();
  });
  await app.get(DbService).init({ memory: opts.memory });
  await app.get(SeedService).run();
  return app;
}
