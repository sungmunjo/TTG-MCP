import { createApp } from './app.js';
import { createStaticTokenVerifier } from './auth.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';

const config = loadConfig();
const db = createPool(config);
const { app, close } = createApp({
  db,
  verifier: createStaticTokenVerifier(config.MCP_TOKENS),
  host: config.HOST,
  allowedHosts: config.MCP_ALLOWED_HOSTS,
});

const server = app.listen(config.PORT, config.HOST, (error?: Error) => {
  if (error) throw error;
  console.log(`ttg-mcp 시작: http://${config.HOST}:${config.PORT}/mcp`);
});

async function shutdown() {
  // 진행 중인 요청이 끝나지 않아도 10초 뒤에는 종료한다
  setTimeout(() => process.exit(1), 10_000).unref();
  await close();
  await new Promise((resolve) => server.close(resolve));
  await db.end();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
