-- MCP 서버 전용 읽기 계정. DB 관리자 계정으로 한 번만 실행한다.
--   psql "..." -v ON_ERROR_STOP=1 -v mcp_password="$MCP_DB_PASSWORD" -f create-mcp-role.sql
--
-- 컬럼 단위로 권한을 준다. 이메일, 전화번호, 주소, 비밀번호, 초대 코드, 리프레시 토큰은
-- 여기에 없으므로 MCP 서버 코드에 실수가 있어도 읽을 수 없다.
BEGIN;

CREATE ROLE ttg_mcp LOGIN PASSWORD :'mcp_password' CONNECTION LIMIT 6;
ALTER ROLE ttg_mcp SET default_transaction_read_only = on;
ALTER ROLE ttg_mcp SET statement_timeout = '5s';

GRANT USAGE ON SCHEMA ttg_service TO ttg_mcp;

GRANT SELECT (user_id, user_name) ON ttg_service.users TO ttg_mcp;
GRANT SELECT (group_id, group_name, description, group_status, created_at, created_by) ON ttg_service.groups TO ttg_mcp;
GRANT SELECT (id, group_id, user_id, role, joined_at) ON ttg_service.group_members TO ttg_mcp;
GRANT SELECT (meeting_id, group_id, title, description, scheduled_at, session_id, recurrence_type,
              recurrence_end_date, created_by) ON ttg_service.meetings TO ttg_mcp;
GRANT SELECT (session_id, session_name, group_id, status, started_at, ended_at) ON ttg_service.sessions TO ttg_mcp;
GRANT SELECT (id, session_id, meeting_id, content, created_by, created_at, updated_at)
  ON ttg_service.meeting_minutes TO ttg_mcp;

COMMIT;
