import { createApp } from './bootstrap';
import { loadConfig } from './config';

async function main() {
  const config = loadConfig();
  const app = await createApp();
  const host = process.env.API_HOST ?? '127.0.0.1';
  await app.listen(config.port, host);
  // eslint-disable-next-line no-console
  console.log(`[bunyan-api] listening on http://${host}:${config.port}`);
  const stop = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error('[bunyan-api] failed to start:', e);
  process.exit(1);
});
