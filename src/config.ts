import { z } from 'zod';

const MIN_TOKEN_LENGTH = 32;

export interface TokenEntry {
  name: string;
  token: string;
}

function parseTokens(raw: string, ctx: z.RefinementCtx): TokenEntry[] {
  const entries = raw 
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const separator = part.indexOf(':');
      return { name: part.slice(0, Math.max(separator, 0)), token: part.slice(separator + 1) };
    });
  // 오류 메시지에 토큰 값을 넣지 않는다 (로그로 새어 나가지 않게)
  if (entries.length === 0) ctx.addIssue({ code: 'custom', message: '토큰이 하나 이상 필요합니다' });
  for (const [index, { name, token }] of entries.entries()) {
    if (!name) ctx.addIssue({ code: 'custom', message: `${index + 1}번째 항목이 "이름:토큰" 형식이 아닙니다` });
    if (token.length < MIN_TOKEN_LENGTH) {
      ctx.addIssue({ code: 'custom', message: `${index + 1}번째 토큰이 ${MIN_TOKEN_LENGTH}자보다 짧습니다` });
    }
  }
  return entries;
}

const envSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(20401),
  MCP_TOKENS: z.string().transform(parseTokens),
  MCP_ALLOWED_HOSTS: z
    .string()
    .default('')
    .transform((raw) => raw.split(',').map((host) => host.trim()).filter(Boolean)),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().default(5432),
  DB_NAME: z.string().min(1).default('ttg_database'),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  // 실수로 빠뜨려도 암호화 없이 접속하지 않도록 기본값은 on
  DB_SSL: z.enum(['on', 'off']).default('on'),
  DB_SSL_CA_FILE: z.string().optional(),
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`환경변수 설정이 잘못되었습니다.\n${details}`);
  }
  return result.data;
}
