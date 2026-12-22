import { expect, test } from 'vitest';
import { loadConfig } from '../src/config.js';

const base = { DB_HOST: 'db', DB_USERNAME: 'u', DB_PASSWORD: 'p', MCP_TOKENS: `me:${'a'.repeat(32)}` };

test('토큰 여러 개를 읽고 DB_SSL 은 기본으로 켠다', () => {
  const config = loadConfig({ ...base, MCP_TOKENS: `a:${'1'.repeat(32)}, b:${'2'.repeat(32)}` });
  expect(config.MCP_TOKENS.map((entry) => entry.name)).toEqual(['a', 'b']);
  expect(config.DB_SSL).toBe('on');
});

test.each(['', 'me:short', 'x'.repeat(40), `:${'a'.repeat(32)}`])('잘못된 토큰 설정 %j 은 시작을 막는다', (tokens) => {
  expect(() => loadConfig({ ...base, MCP_TOKENS: tokens })).toThrow(/MCP_TOKENS/);
});

test('오류 메시지에 토큰 값이 나오지 않는다', () => {
  expect(() => loadConfig({ ...base, MCP_TOKENS: 'me:my-secret' })).toThrow(expect.not.objectContaining({ message: expect.stringContaining('my-secret') }));
});
