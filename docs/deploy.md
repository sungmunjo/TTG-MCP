# 처음 배포하는 순서

순서가 중요합니다. **이미지가 ECR에 없는데 TTG-service를 먼저 배포하면 `api` 배포까지 실패합니다.**

## 1. ECR 저장소 만들기 (AWS 콘솔)

ECR → Repositories → Create에서 `ttg-mcp`를 만듭니다. 설정은 `ttg-service`와 같습니다.
- Tag mutability: Mutable
- Lifecycle policy: Image count more than 10 → Expire

## 2. TTG-MCP 이미지 올리기 (GitHub, Jenkins)

1. TTG-MCP를 `main`에 push합니다.
2. Jenkins → 새로운 Item → Pipeline, 이름 `ttg-mcp`. 기존 Job과 똑같이 설정하고 URL만 `https://github.com/sungmunjo/TTG-MCP.git`로 합니다.
3. **지금 빌드**를 한 번 누릅니다. "compose 에 mcp 가 아직 없음"이 나오고 성공하면 정상입니다.
4. TTG-MCP 저장소에도 Webhook을 추가합니다 (다른 저장소와 같은 값).

ECR `ttg-mcp`에 `latest` 이미지가 보이면 다음으로 넘어갑니다.

## 3. DB 읽기 전용 계정과 토큰 만들기 (앱 서버)

내 PC의 TTG-MCP 폴더에서 SQL 파일을 서버로 보냅니다 (PowerShell).

```powershell
scp -i "$HOME\.ssh\ttg-key.pem" sql/create-mcp-role.sql ubuntu@<앱 서버 IP>:/tmp/
```

앱 서버에 SSH로 접속해서 `.env`에 값을 추가합니다. **한 번만** 실행합니다.

```bash
cd /opt/ttg
cp .env .env.bak
cat >> .env <<EOF

MCP_TAG=latest
MCP_DB_PASSWORD=$(openssl rand -hex 32)
MCP_TOKENS=me:$(openssl rand -hex 32)
EOF
```

RDS에 계정을 만듭니다. 마지막에 `COMMIT`이 나오면 성공입니다.

```bash
env_value() { grep "^$1=" .env | cut -d= -f2-; }
docker run --rm -i -e PGPASSWORD="$(env_value DB_PASSWORD)" postgres:16 \
  psql "host=$(env_value DB_HOST) user=dbadmin dbname=ttg_database sslmode=require" \
  -v ON_ERROR_STOP=1 -v mcp_password="$(env_value MCP_DB_PASSWORD)" < /tmp/create-mcp-role.sql
```

## 4. compose와 nginx 연결하기 (TTG-service)

TTG-service의 `infra/mcp` 브랜치를 `main`에 머지합니다. Jenkins가 자동으로 배포합니다.

## 5. 확인

앱 서버에서:

```bash
cd /opt/ttg
docker compose ps mcp            # Up ... (healthy)
docker compose logs --tail 20 mcp
```

내 PC에서 토큰 없이 호출하면 `401`이 나와야 합니다 (PowerShell).

```powershell
curl.exe -s -o NUL -w "%{http_code}" -X POST https://talktogether-moon.com/mcp
```

## 6. Claude Code 연결

토큰은 앱 서버에서 `grep '^MCP_TOKENS=' /opt/ttg/.env`로 확인합니다. `me:` 뒤의 값만 씁니다.

```powershell
claude mcp add --scope user --transport http ttg https://talktogether-moon.com/mcp --header "Authorization: Bearer <토큰>"
```

Claude Code에서 "TTG 그룹 목록 보여줘"라고 물어 결과가 나오면 끝입니다. 헬스체크는 DB를 확인하지 않으므로 이 단계까지 해야 DB 연결이 검증됩니다.

# 운영

- **토큰 추가, 교체:** `.env`의 `MCP_TOKENS`를 `me:...,friend:...`처럼 고치고 `docker compose up -d mcp`
- **되돌리기:** MCP만 멈추려면 `docker compose stop mcp`. 다음 배포 때 다시 뜨므로, 완전히 빼려면 TTG-service의 변경을 revert합니다.

| 증상 | 원인 |
|---|---|
| `mcp`가 계속 Restarting | `.env` 값 누락. `docker compose logs mcp`에 이름이 나옵니다 |
| `/mcp`가 401 | 토큰이 틀림 (`me:`까지 넣지 않았는지 확인) |
| `/mcp`가 403 | 도메인이 아닌 IP로 접속함 |
| `/mcp`가 404 | nginx가 새 설정을 읽지 않음. `docker compose exec nginx nginx -s reload` |
| `/mcp`가 502 | `mcp` 컨테이너가 떠 있지 않음 |
| 도구가 "서버 오류"를 반환 | DB 접속 실패. `docker compose logs mcp` 확인 |
