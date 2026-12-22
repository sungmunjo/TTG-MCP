# TTG-MCP

TalkTogether(TTG)의 그룹, 회의 일정, 회의록을 Claude 같은 AI 클라이언트에서 조회하는 **읽기 전용** MCP 서버입니다.
본인과 소수 개발자용이며, 토큰을 가진 사람은 **모든 그룹의 데이터를 볼 수 있습니다**(사용자별 격리 없음).

## 도구

| 도구 | 하는 일 |
|---|---|
| `list_groups` | 그룹 목록, 이름 검색 |
| `get_group` | 그룹 상세와 멤버 |
| `list_meetings` | 회의 일정 (그룹, 기간, 단어로 검색) |
| `search_meeting_minutes` | 회의록 검색 (발췌) |
| `get_meeting_minutes` | 회의록 전문 |

## 로컬 실행

Node.js 22 이상과 Docker가 필요합니다.

```bash
npm install
npm run db:up      # 가짜 데이터가 든 로컬 PostgreSQL 16 (포트 55432)
npm test
```

서버를 띄우려면 `.env.example`을 `.env`로 복사하고 `MCP_TOKENS`를 채운 뒤 `npm run dev`를 실행합니다.
로컬 DB는 `npm run db:down`으로 데이터까지 삭제합니다.

Claude Code 연결:

```bash
claude mcp add --transport http ttg http://127.0.0.1:20401/mcp --header "Authorization: Bearer <토큰>"
```

## 구조

- `src/config.ts`: 환경변수 검증. 잘못되면 시작하지 않습니다.
- `src/auth.ts`: 고정 토큰 검증. OAuth로 바꿀 때 교체할 부분입니다.
- `src/app.ts`: HTTP, 인증, Host/Origin 검사
- `src/server.ts`: MCP 도구 정의
- `src/queries.ts`: SQL
- `sql/create-mcp-role.sql`: DB 전용 계정 `ttg_mcp`. 읽을 수 있는 컬럼을 여기서 제한합니다.
- `dev/`: 로컬 DB. `01-schema.sql`은 TTG-service의 `V1__init.sql` 복사본이라 스키마가 바뀌면 함께 갱신해야 합니다.

새 컬럼을 조회하려면 `queries.ts`와 `create-mcp-role.sql`의 GRANT를 함께 고칩니다.

## 배포

`main`에 push하면 Jenkins가 배포합니다. 처음 배포하는 순서와 문제 해결은 [docs/deploy.md](docs/deploy.md)에 있습니다.
