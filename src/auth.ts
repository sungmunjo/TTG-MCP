import { createHash, timingSafeEqual } from 'node:crypto';
import { OAuthError, OAuthErrorCode, type OAuthTokenVerifier } from '@modelcontextprotocol/server';
import type { TokenEntry } from './config.js';

const sha256 = (value: string) => createHash('sha256').update(value).digest();

/**
 * 고정 토큰 검증기. OAuth 로 바꿀 때는 이 함수 대신
 * JWT 를 검증하는 OAuthTokenVerifier 를 createApp 에 넘기면 된다.
 */
export function createStaticTokenVerifier(tokens: TokenEntry[]): OAuthTokenVerifier {
  const known = tokens.map(({ name, token }) => ({ name, hash: sha256(token) }));
  return {
    async verifyAccessToken(token) {
      const hash = sha256(token);
      const match = known.find((entry) => timingSafeEqual(entry.hash, hash));
      if (!match) throw new OAuthError(OAuthErrorCode.InvalidToken, 'Invalid token');
      return {
        token,
        clientId: match.name,
        scopes: [],
        // 고정 토큰은 만료가 없지만 SDK 가 만료 시각을 필수로 요구해서 요청마다 채워준다
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      };
    },
  };
}
