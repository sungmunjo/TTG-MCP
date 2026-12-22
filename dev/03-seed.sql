-- 로컬 개발, 테스트용 가짜 데이터
SET search_path = ttg_service;

INSERT INTO users (user_id, user_name, user_email, password, phone_number, role) VALUES
  (1, '김하나', 'hana@example.com', 'secret-hash-1', '01000000001', 'USER'),
  (2, '이두리', 'duri@example.com', 'secret-hash-2', '01000000002', 'USER');

INSERT INTO groups (group_id, group_name, description, group_status, created_at, created_by) VALUES
  (1, '백엔드 스터디', 'Spring 공부 모임', 'ACTIVE', '2026-11-01 10:00', 1),
  (2, '100% 출석반', NULL, 'ACTIVE', '2026-11-02 10:00', 2),
  (3, '삭제된 그룹', NULL, 'DELETED', '2026-11-03 10:00', 1);

INSERT INTO group_members (group_id, user_id, role, joined_at) VALUES
  (1, 1, 'OWNER', '2026-11-01 10:00'), (1, 2, 'MEMBER', '2026-11-01 11:00'), (2, 2, 'OWNER', '2026-11-02 10:00');

INSERT INTO sessions (session_id, session_name, session_type, status, invite_code, group_id, host_id, created_at, started_at, ended_at) VALUES
  ('00000000-0000-0000-0000-000000000001', '킥오프', 'SCHEDULED', 'ENDED', 'TTG-SECRET1', 1, 1, '2026-12-01 09:50', '2026-12-01 10:00', '2026-12-01 11:00'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'INSTANT', 'ENDED', 'TTG-SECRET2', NULL, 2, '2026-12-05 09:50', '2026-12-05 10:00', '2026-12-05 10:30'),
  ('00000000-0000-0000-0000-000000000003', NULL, 'INSTANT', 'ENDED', 'TTG-SECRET3', 3, 1, '2026-12-06 09:50', NULL, NULL);

INSERT INTO meetings (meeting_id, group_id, title, description, scheduled_at, session_id, recurrence_type, recurrence_end_date, created_by, created_at) VALUES
  (1, 1, '프로젝트 킥오프', '범위 논의', '2026-12-01 10:00', '00000000-0000-0000-0000-000000000001', 'NONE', NULL, 1, '2026-11-20 10:00'),
  (2, 1, '주간 회의', NULL, '2026-11-02 10:00', NULL, 'WEEKLY', NULL, 1, '2026-11-01 10:00'),
  (3, 1, '끝난 주간 회의', NULL, '2026-11-03 10:00', NULL, 'WEEKLY', '2026-11-30 00:00', 1, '2026-11-01 10:00'),
  (4, 2, '연말 회고', NULL, '2026-12-31 23:30', NULL, 'NONE', NULL, 2, '2026-12-01 10:00'),
  (5, 3, '삭제된 그룹 회의', NULL, '2026-12-10 10:00', NULL, 'NONE', NULL, 1, '2026-12-01 10:00');

INSERT INTO meeting_minutes (id, session_id, meeting_id, content, created_by, created_at) VALUES
  (1, '00000000-0000-0000-0000-000000000001', 1, '결정: MCP 서버를 만든다. 할 일: Jira 연동 조사', 1, '2026-12-01 11:00'),
  (2, '00000000-0000-0000-0000-000000000002', NULL, repeat('가', 20000) || '마지막', 2, '2026-12-05 10:30'),
  (3, '00000000-0000-0000-0000-000000000003', NULL, '삭제된 그룹의 회의록', 1, '2026-12-06 10:30');
