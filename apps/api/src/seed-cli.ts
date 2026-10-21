import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { buildModule } from './app.module';
import { loadConfig } from './config';
import { DbService } from './db/db.service';
import { SeedService } from './seed/seed.service';

/** `npm run seed`: apply migrations and add any users of the users file that are missing. */
async function main() {
  const app = await NestFactory.createApplicationContext(buildModule(loadConfig()), { logger: ['log', 'warn', 'error'] });
  await app.get(DbService).init();
  await app.get(SeedService).run();
  await app.close();
}
main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
