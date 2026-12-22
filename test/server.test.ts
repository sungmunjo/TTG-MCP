// 로컬 DB 가 필요하다: npm run db:up
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createStaticTokenVerifier } from '../src/auth.js';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db.js';

const TOKEN = 'test-token-'.padEnd(40, 'x');
let db: Pool;
let http: Server;
let url: URL;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const config = loadConfig({
    MCP_TOKENS: `tester:${TOKEN}`,
    DB_HOST: '127.0.0.1',
    DB_PORT: '55432',
    DB_USERNAME: 'ttg_mcp',
    DB_PASSWORD: 'local-dev-only',
    DB_SSL: 'off',
  });
  db = createPool(config);
  const { app } = createApp({ db, verifier: createStaticTokenVerifier(config.MCP_TOKENS), host: '127.0.0.1', allowedHosts: [] });
  await new Promise<void>((resolve) => (http = app.listen(0, '127.0.0.1', () => resolve())));
  url = new URL(`http://127.0.0.1:${(http.address() as AddressInfo).port}/mcp`);
});

afterAll(async () => {
  http.closeAllConnections();
  await new Promise((resolve) => http.close(resolve));
  await db.end();
});

async function connect(mode: 'legacy' | 'auto' = 'auto') {
  const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } } }));
  return client;
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const client = await connect();
  const result = await client.callTool({ name, arguments: args });
  await client.close();
  const text = (result.content as { text: string }[])[0]!.text;
  return { isError: result.isError ?? false, text, data: result.isError ? null : JSON.parse(text) };
}

const ids = (rows: any[], key: string) => rows.map((row) => row[key]);

describe('접속', () => {
  const post = (headers: Record<string, string>) =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });

  test('토큰이 없거나 틀리면 401', async () => {
    expect((await post({})).status).toBe(401);
    expect((await post({ Authorization: 'Bearer wrong' })).status).toBe(401);
  });

  test('허용하지 않은 Origin 은 403', async () => {
    expect((await post({ Authorization: `Bearer ${TOKEN}`, Origin: 'https://evil.example' })).status).toBe(403);
  });

  test.each(['legacy', 'auto'] as const)('%s 방식 클라이언트가 도구 5개를 본다', async (mode) => {
    const client = await connect(mode);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'get_group', 'get_meeting_minutes', 'list_groups', 'list_meetings', 'search_meeting_minutes',
    ]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
    await client.close();
  });
});

describe('그룹', () => {
  test('삭제된 그룹은 빠지고 멤버 수가 나온다', async () => {
    const { data } = await call('list_groups');
    expect(data.map((g: any) => [g.group_id, g.member_count])).toEqual([[2, 1], [1, 2]]);
    expect((await call('get_group', { group_id: 3 })).isError).toBe(true);
  });

  test('검색어의 % 는 와일드카드가 아니라 글자로 취급한다', async () => {
    expect(ids((await call('list_groups', { query: '%' })).data, 'group_id')).toEqual([2]);
  });

  test('상세에 멤버 이름은 나오고 이메일은 나오지 않는다', async () => {
    const { data, text } = await call('get_group', { group_id: 1 });
    expect(ids(data.members, 'user_name')).toEqual(['김하나', '이두리']);
    expect(text).not.toContain('@');
  });
});

describe('회의', () => {
  test('삭제된 그룹의 회의는 빠진다', async () => {
    expect(ids((await call('list_meetings')).data, 'meeting_id')).toEqual([4, 1, 3, 2]);
  });

  test('기간 조회는 종료일 당일과 진행 중인 반복 회의를 포함하고, 끝난 반복은 뺀다', async () => {
    const { data } = await call('list_meetings', { from: '2026-12-01', to: '2026-12-31' });
    expect(ids(data, 'meeting_id')).toEqual([4, 1, 2]);
  });

  test('시각은 DB 값 그대로이고 회의록 ID 가 연결된다', async () => {
    const { data } = await call('list_meetings', { query: '킥오프' });
    expect(data).toMatchObject([{ scheduled_at: '2026-12-01T10:00:00', minutes_ids: [1], session_status: 'ENDED' }]);
  });

  test('잘못된 날짜는 거부한다', async () => {
    expect((await call('list_meetings', { from: '2026-13-01' }).catch(() => ({ isError: true }))).isError).toBe(true);
  });
});

describe('회의록', () => {
  test('검색하면 발췌가 나오고 삭제된 그룹의 것은 빠진다', async () => {
    const { data } = await call('search_meeting_minutes', { query: 'jira' });
    expect(data).toMatchObject([{ minutes_id: 1, excerpt: expect.stringContaining('Jira 연동') }]);
    expect(ids((await call('search_meeting_minutes')).data, 'minutes_id')).toEqual([2, 1]);
    expect((await call('get_meeting_minutes', { minutes_id: 3 })).isError).toBe(true);
  });

  test('긴 회의록은 나눠서 끝까지 읽을 수 있다', async () => {
    const first = (await call('get_meeting_minutes', { minutes_id: 2 })).data;
    expect(first.next_offset).toBe(20_000);
    const second = (await call('get_meeting_minutes', { minutes_id: 2, offset: first.next_offset })).data;
    expect(second).toMatchObject({ content: '마지막', next_offset: null });
  });
});

describe('DB 계정 권한', () => {
  test.each([
    'SELECT password FROM ttg_service.users',
    'SELECT user_email FROM ttg_service.users',
    'SELECT invite_code FROM ttg_service.sessions',
    'SELECT token FROM ttg_service.refresh_token',
    'SELECT * FROM ttg_service.account',
  ])('%s 거부', async (sql) => {
    await expect(db.query(sql)).rejects.toMatchObject({ code: '42501' });
  });

  test('읽기 전용 설정을 꺼도 쓰기 권한이 없다', async () => {
    const connection = await db.connect();
    try {
      await connection.query('SET default_transaction_read_only = off');
      await expect(connection.query("UPDATE ttg_service.groups SET group_name = 'x'")).rejects.toMatchObject({ code: '42501' });
    } finally {
      connection.release(true);
    }
  });
});

test('DB 오류 원문은 클라이언트에 노출하지 않는다', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const query = vi.spyOn(db, 'query').mockImplementation(() => Promise.reject(new Error('internal-db-host refused')));
  const result = await call('list_groups');
  query.mockRestore();
  log.mockRestore();
  expect(result.isError).toBe(true);
  expect(result.text).not.toContain('internal-db-host');
});
