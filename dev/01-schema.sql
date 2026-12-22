-- TTG-service 의 db/migration/V1__init.sql 복사본 (로컬 개발, 테스트 전용)
CREATE SCHEMA IF NOT EXISTS ttg_service;
-- 2026-12 기준 스키마 (Hibernate ddl-auto 가 만들던 것을 pg_dump --schema-only 로 뽑음)
-- 이미 테이블이 있는 DB(RDS, 로컬)는 baseline-on-migrate 로 이 파일을 건너뛰고, 빈 DB 에서만 실행된다


CREATE TABLE ttg_service.account (
    user_id bigint NOT NULL,
    address character varying(255),
    create_time timestamp(6) without time zone,
    password character varying(255),
    phone_number character varying(11),
    role character varying(255),
    update_time timestamp(6) without time zone,
    user_email character varying(255),
    user_name character varying(255)
);

CREATE SEQUENCE ttg_service.account_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.account_user_id_seq OWNED BY ttg_service.account.user_id;

CREATE TABLE ttg_service.group_members (
    id bigint NOT NULL,
    joined_at timestamp(6) without time zone NOT NULL,
    role character varying(20) NOT NULL,
    group_id bigint NOT NULL,
    user_id bigint NOT NULL,
    CONSTRAINT group_members_role_check CHECK (((role)::text = ANY ((ARRAY['OWNER'::character varying, 'ADMIN'::character varying, 'MEMBER'::character varying])::text[])))
);

CREATE SEQUENCE ttg_service.group_members_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.group_members_id_seq OWNED BY ttg_service.group_members.id;

CREATE TABLE ttg_service.groups (
    group_id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    description character varying(500),
    group_image_path character varying(500),
    group_name character varying(100) NOT NULL,
    group_status character varying(20) NOT NULL,
    updated_at timestamp(6) without time zone,
    created_by bigint NOT NULL,
    updated_by bigint,
    CONSTRAINT groups_group_status_check CHECK (((group_status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'INACTIVE'::character varying, 'DELETED'::character varying])::text[])))
);

CREATE SEQUENCE ttg_service.groups_group_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.groups_group_id_seq OWNED BY ttg_service.groups.group_id;

CREATE TABLE ttg_service.meeting_minutes (
    id bigint NOT NULL,
    content text,
    created_at timestamp(6) without time zone NOT NULL,
    updated_at timestamp(6) without time zone,
    created_by bigint NOT NULL,
    meeting_id bigint,
    session_id uuid NOT NULL
);

CREATE SEQUENCE ttg_service.meeting_minutes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.meeting_minutes_id_seq OWNED BY ttg_service.meeting_minutes.id;

CREATE TABLE ttg_service.meetings (
    meeting_id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    description character varying(1000),
    recurrence_end_date timestamp(6) without time zone,
    recurrence_type character varying(20) NOT NULL,
    scheduled_at timestamp(6) without time zone NOT NULL,
    title character varying(200) NOT NULL,
    created_by bigint NOT NULL,
    group_id bigint NOT NULL,
    session_id uuid,
    CONSTRAINT meetings_recurrence_type_check CHECK (((recurrence_type)::text = ANY ((ARRAY['NONE'::character varying, 'DAILY'::character varying, 'WEEKLY'::character varying, 'MONTHLY'::character varying])::text[])))
);

CREATE SEQUENCE ttg_service.meetings_meeting_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.meetings_meeting_id_seq OWNED BY ttg_service.meetings.meeting_id;

CREATE TABLE ttg_service.refresh_token (
    id bigint NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    expires_at timestamp(6) without time zone NOT NULL,
    token character varying(512) NOT NULL,
    user_id bigint NOT NULL
);

CREATE SEQUENCE ttg_service.refresh_token_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.refresh_token_id_seq OWNED BY ttg_service.refresh_token.id;

CREATE TABLE ttg_service.session_participants (
    id bigint NOT NULL,
    joined_at timestamp(6) without time zone NOT NULL,
    left_at timestamp(6) without time zone,
    role character varying(20) NOT NULL,
    session_id uuid NOT NULL,
    user_id bigint,
    CONSTRAINT session_participants_role_check CHECK (((role)::text = ANY ((ARRAY['HOST'::character varying, 'MEMBER'::character varying])::text[])))
);

CREATE SEQUENCE ttg_service.session_participants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.session_participants_id_seq OWNED BY ttg_service.session_participants.id;

CREATE TABLE ttg_service.sessions (
    session_id uuid NOT NULL,
    created_at timestamp(6) without time zone NOT NULL,
    ended_at timestamp(6) without time zone,
    invite_code character varying(20) NOT NULL,
    session_name character varying(100),
    session_type character varying(20) NOT NULL,
    started_at timestamp(6) without time zone,
    status character varying(20) NOT NULL,
    group_id bigint,
    host_id bigint NOT NULL,
    CONSTRAINT sessions_session_type_check CHECK (((session_type)::text = ANY ((ARRAY['INSTANT'::character varying, 'SCHEDULED'::character varying])::text[]))),
    CONSTRAINT sessions_status_check CHECK (((status)::text = ANY ((ARRAY['WAITING'::character varying, 'ACTIVE'::character varying, 'ENDED'::character varying])::text[])))
);

CREATE TABLE ttg_service.users (
    user_id bigint NOT NULL,
    address character varying(255),
    create_time timestamp(6) without time zone,
    password character varying(255),
    phone_number character varying(11),
    role character varying(255),
    update_time timestamp(6) without time zone,
    user_email character varying(255),
    user_name character varying(255)
);

CREATE SEQUENCE ttg_service.users_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ttg_service.users_user_id_seq OWNED BY ttg_service.users.user_id;

ALTER TABLE ONLY ttg_service.account ALTER COLUMN user_id SET DEFAULT nextval('ttg_service.account_user_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.group_members ALTER COLUMN id SET DEFAULT nextval('ttg_service.group_members_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.groups ALTER COLUMN group_id SET DEFAULT nextval('ttg_service.groups_group_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.meeting_minutes ALTER COLUMN id SET DEFAULT nextval('ttg_service.meeting_minutes_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.meetings ALTER COLUMN meeting_id SET DEFAULT nextval('ttg_service.meetings_meeting_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.refresh_token ALTER COLUMN id SET DEFAULT nextval('ttg_service.refresh_token_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.session_participants ALTER COLUMN id SET DEFAULT nextval('ttg_service.session_participants_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.users ALTER COLUMN user_id SET DEFAULT nextval('ttg_service.users_user_id_seq'::regclass);

ALTER TABLE ONLY ttg_service.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY ttg_service.group_members
    ADD CONSTRAINT group_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY ttg_service.groups
    ADD CONSTRAINT groups_pkey PRIMARY KEY (group_id);

ALTER TABLE ONLY ttg_service.meeting_minutes
    ADD CONSTRAINT meeting_minutes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY ttg_service.meetings
    ADD CONSTRAINT meetings_pkey PRIMARY KEY (meeting_id);

ALTER TABLE ONLY ttg_service.refresh_token
    ADD CONSTRAINT refresh_token_pkey PRIMARY KEY (id);

ALTER TABLE ONLY ttg_service.session_participants
    ADD CONSTRAINT session_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY ttg_service.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (session_id);

ALTER TABLE ONLY ttg_service.sessions
    ADD CONSTRAINT uk_ndsauuqhfi1525k0fgjipwm13 UNIQUE (invite_code);

ALTER TABLE ONLY ttg_service.group_members
    ADD CONSTRAINT ukp940p7g0r9yihubnf6rtaheog UNIQUE (group_id, user_id);

ALTER TABLE ONLY ttg_service.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY ttg_service.meeting_minutes
    ADD CONSTRAINT fk2kaic07c9fhvg2r6u5asq8vr8 FOREIGN KEY (meeting_id) REFERENCES ttg_service.meetings(meeting_id);

ALTER TABLE ONLY ttg_service.meeting_minutes
    ADD CONSTRAINT fk4huailyqoscklfpgt8pykwera FOREIGN KEY (session_id) REFERENCES ttg_service.sessions(session_id);

ALTER TABLE ONLY ttg_service.sessions
    ADD CONSTRAINT fk77d1q7w72x138f8flf5bwa2it FOREIGN KEY (host_id) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.session_participants
    ADD CONSTRAINT fk8xfwj36mmvol1rv36lrjoy4yy FOREIGN KEY (user_id) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.meetings
    ADD CONSTRAINT fk91iiqwhms7obbc92so3wxqq6f FOREIGN KEY (created_by) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.session_participants
    ADD CONSTRAINT fkcnrgb2l4q6ou1o9pxj7ie0x35 FOREIGN KEY (session_id) REFERENCES ttg_service.sessions(session_id);

ALTER TABLE ONLY ttg_service.meeting_minutes
    ADD CONSTRAINT fkcwkd1uw0vfcfr4oofxah3i6bo FOREIGN KEY (created_by) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.meetings
    ADD CONSTRAINT fkf7fp89gv1pwx5qegvv8l8v25f FOREIGN KEY (group_id) REFERENCES ttg_service.groups(group_id);

ALTER TABLE ONLY ttg_service.refresh_token
    ADD CONSTRAINT fkjtx87i0jvq2svedphegvdwcuy FOREIGN KEY (user_id) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.groups
    ADD CONSTRAINT fkkhpvhy2p2c1un4krvhwnau23b FOREIGN KEY (created_by) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.group_members
    ADD CONSTRAINT fkkv9vlrye4rmhqjq4qohy2n5a6 FOREIGN KEY (group_id) REFERENCES ttg_service.groups(group_id);

ALTER TABLE ONLY ttg_service.groups
    ADD CONSTRAINT fknf1s1mct3dd1un2nya2pmu9pf FOREIGN KEY (updated_by) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.group_members
    ADD CONSTRAINT fknr9qg33qt2ovmv29g4vc3gtdx FOREIGN KEY (user_id) REFERENCES ttg_service.users(user_id);

ALTER TABLE ONLY ttg_service.sessions
    ADD CONSTRAINT fkoe4m71777rckrv22mxmi8gjnw FOREIGN KEY (group_id) REFERENCES ttg_service.groups(group_id);

ALTER TABLE ONLY ttg_service.meetings
    ADD CONSTRAINT fksf6o53nrivqq1tfvsj816twde FOREIGN KEY (session_id) REFERENCES ttg_service.sessions(session_id);

