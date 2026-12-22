import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { Config } from './config.js';

const { builtins } = pg.types;
// bigint 는 pg 가 문자열로 주므로 숫자로 바꾼다 (ID 와 count 는 안전한 정수 범위)
pg.types.setTypeParser(builtins.INT8, Number);
// timestamp(시간대 없음)를 Date 로 바꾸면 서버 시간대만큼 어긋나므로 DB 값을 그대로 쓴다
pg.types.setTypeParser(builtins.TIMESTAMP, (value) => value.replace(' ', 'T'));

export function createPool(config: Config): pg.Pool {
  const pool = new pg.Pool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    database: config.DB_NAME,
    user: config.DB_USERNAME,
    password: config.DB_PASSWORD,
    ssl:
      config.DB_SSL === 'on'
        ? { ca: config.DB_SSL_CA_FILE ? readFileSync(config.DB_SSL_CA_FILE, 'utf8') : undefined }
        : false,
    application_name: 'ttg-mcp',
    // db.t4g.micro 의 연결 수를 api 와 나눠 쓰므로 작게 잡는다
    max: 3,
    connectionTimeoutMillis: 5_000,
    query_timeout: 10_000,
  });
  // 유휴 연결이 끊겼을 때 프로세스가 죽지 않게 한다. 다음 쿼리에서 새로 연결된다
  pool.on('error', (error) => console.error('DB 유휴 연결 오류:', error.message));
  return pool;
}
