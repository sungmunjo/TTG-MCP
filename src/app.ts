import { createMcpExpressApp, requireBearerAuth } from '@modelcontextprotocol/express';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, type OAuthTokenVerifier } from '@modelcontextprotocol/server';
import type { Pool } from 'pg';
import { createServer } from './server.js';

export function createApp(options: { db: Pool; verifier: OAuthTokenVerifier; host: string; allowedHosts: string[] }) {
  const allowedHosts = ['localhost', '127.0.0.1', '[::1]', ...options.allowedHosts];
  const app = createMcpExpressApp({ host: options.host, allowedHosts, allowedOrigins: allowedHosts });
  app.disable('x-powered-by');

  // 컨테이너 헬스체크용. nginx 는 /mcp 만 넘기므로 외부에는 열리지 않는다
  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // 요청마다 새 서버를 만드는 무상태 방식이라 재배포해도 끊길 세션이 없다
  const handler = createMcpHandler((ctx) => createServer(options.db, ctx.authInfo?.clientId ?? 'unknown'), {
    onerror: (error) => console.error('MCP 요청 오류:', error.message),
  });
  const mcp = toNodeHandler(handler);
  app.all('/mcp', requireBearerAuth({ verifier: options.verifier }), (req, res) => mcp(req, res, req.body));

  return { app, close: () => handler.close() };
}
