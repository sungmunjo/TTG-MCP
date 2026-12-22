import type { Pool } from 'pg';

// 여기서 읽는 컬럼은 sql/create-mcp-role.sql 의 GRANT 목록과 맞아야 한다.

export const MINUTES_CHUNK_SIZE = 20_000;

export async function listGroups(db: Pool, args: { query?: string; limit: number }) {
  const { rows } = await db.query(
    `SELECT g.group_id, g.group_name, g.description, g.group_status, g.created_at,
            (SELECT count(*) FROM ttg_service.group_members m WHERE m.group_id = g.group_id) AS member_count
       FROM ttg_service.groups g
      WHERE g.group_status <> 'DELETED'
        AND ($1::text IS NULL OR strpos(lower(g.group_name), lower($1)) > 0)
      ORDER BY g.group_id DESC
      LIMIT $2`,
    [args.query ?? null, args.limit],
  );
  return rows;
}

export async function getGroup(db: Pool, groupId: number) {
  const { rows } = await db.query(
    `SELECT g.group_id, g.group_name, g.description, g.group_status, g.created_at, u.user_name AS created_by
       FROM ttg_service.groups g
       JOIN ttg_service.users u ON u.user_id = g.created_by
      WHERE g.group_id = $1 AND g.group_status <> 'DELETED'`,
    [groupId],
  );
  if (!rows[0]) return null;
  const members = await db.query(
    `SELECT m.user_id, u.user_name, m.role, m.joined_at
       FROM ttg_service.group_members m
       JOIN ttg_service.users u ON u.user_id = m.user_id
      WHERE m.group_id = $1
      ORDER BY m.joined_at, m.id`,
    [groupId],
  );
  return { ...rows[0], members: members.rows };
}

export async function listMeetings(
  db: Pool,
  args: { group_id?: number; from?: string; to?: string; query?: string; limit: number },
) {
  // 반복 회의는 첫 회차만 저장되어 있으므로, 기간 전에 시작했어도 반복이 안 끝났으면 포함한다
  const { rows } = await db.query(
    `SELECT mt.meeting_id, mt.title, mt.description, mt.scheduled_at, mt.recurrence_type, mt.recurrence_end_date,
            mt.group_id, g.group_name, u.user_name AS created_by,
            mt.session_id, s.status AS session_status, s.started_at, s.ended_at,
            (SELECT COALESCE(json_agg(mm.id ORDER BY mm.id), '[]'::json) FROM ttg_service.meeting_minutes mm
              WHERE mm.meeting_id = mt.meeting_id) AS minutes_ids
       FROM ttg_service.meetings mt
       JOIN ttg_service.groups g ON g.group_id = mt.group_id
       JOIN ttg_service.users u ON u.user_id = mt.created_by
       LEFT JOIN ttg_service.sessions s ON s.session_id = mt.session_id
      WHERE g.group_status <> 'DELETED'
        AND ($1::bigint IS NULL OR mt.group_id = $1)
        AND ($2::date IS NULL
             OR mt.scheduled_at >= $2::date
             OR (mt.recurrence_type <> 'NONE'
                 AND (mt.recurrence_end_date IS NULL OR mt.recurrence_end_date >= $2::date)))
        AND ($3::date IS NULL OR mt.scheduled_at < $3::date + 1)
        AND ($4::text IS NULL
             OR strpos(lower(mt.title), lower($4)) > 0
             OR strpos(lower(mt.description), lower($4)) > 0)
      ORDER BY mt.scheduled_at DESC, mt.meeting_id DESC
      LIMIT $5`,
    [args.group_id ?? null, args.from ?? null, args.to ?? null, args.query ?? null, args.limit],
  );
  return rows;
}

// 그룹 없는 즉석 세션의 회의록도 있으므로 LEFT JOIN 으로 잇는다
const MINUTES_FROM = `
       FROM ttg_service.meeting_minutes mm
       JOIN ttg_service.sessions s ON s.session_id = mm.session_id
       JOIN ttg_service.users u ON u.user_id = mm.created_by
       LEFT JOIN ttg_service.meetings mt ON mt.meeting_id = mm.meeting_id
       LEFT JOIN ttg_service.groups g ON g.group_id = COALESCE(mt.group_id, s.group_id)
      WHERE (g.group_id IS NULL OR g.group_status <> 'DELETED')`;

const MINUTES_COLUMNS = `mm.id AS minutes_id, mm.meeting_id, mt.title AS meeting_title, mm.session_id, s.session_name,
            g.group_id, g.group_name, u.user_name AS created_by, mm.created_at, mm.updated_at,
            COALESCE(length(mm.content), 0) AS content_length`;

export async function searchMeetingMinutes(
  db: Pool,
  args: { query?: string; group_id?: number; meeting_id?: number; limit: number },
) {
  const { rows } = await db.query(
    `SELECT ${MINUTES_COLUMNS},
            substr(mm.content, greatest(1, COALESCE(strpos(lower(mm.content), lower($1)), 1) - 100), 300) AS excerpt
     ${MINUTES_FROM}
        AND ($1::text IS NULL
             OR strpos(lower(mm.content), lower($1)) > 0
             OR strpos(lower(mt.title), lower($1)) > 0)
        AND ($2::bigint IS NULL OR g.group_id = $2)
        AND ($3::bigint IS NULL OR mm.meeting_id = $3)
      ORDER BY mm.created_at DESC, mm.id DESC
      LIMIT $4`,
    [args.query ?? null, args.group_id ?? null, args.meeting_id ?? null, args.limit],
  );
  return rows;
}

export async function getMeetingMinutes(db: Pool, args: { minutes_id: number; offset: number }) {
  const { rows } = await db.query(
    `SELECT ${MINUTES_COLUMNS}, substr(mm.content, $2::int + 1, $3::int) AS content
     ${MINUTES_FROM}
        AND mm.id = $1`,
    [args.minutes_id, args.offset, MINUTES_CHUNK_SIZE],
  );
  const row = rows[0];
  if (!row) return null;
  const end = args.offset + MINUTES_CHUNK_SIZE;
  return { ...row, next_offset: end < row.content_length ? end : null };
}
