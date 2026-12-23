CREATE TABLE interview_sessions (
    id uuid PRIMARY KEY,
    title varchar(160) NOT NULL,
    kind varchar(16) NOT NULL CHECK (kind IN ('INTERVIEW','GD')),
    owner_id uuid NOT NULL REFERENCES app_users(id),
    scheduled_at timestamptz NOT NULL,
    duration_seconds integer NOT NULL CHECK (duration_seconds BETWEEN 60 AND 14400),
    capacity integer NOT NULL CHECK (capacity BETWEEN 2 AND 30),
    status varchar(16) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','LIVE','ENDED')),
    started_at timestamptz,
    ends_at timestamptz,
    ended_at timestamptz,
    coding_enabled boolean NOT NULL DEFAULT false,
    language varchar(16) NOT NULL DEFAULT 'PYTHON' CHECK (language IN ('PYTHON','JAVA','CPP')),
    document bytea,
    execution jsonb,
    execution_started_at timestamptz,
    recording_id varchar(128),
    recording_status varchar(16) NOT NULL DEFAULT 'IDLE',
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (kind <> 'INTERVIEW' OR capacity = 2)
);
CREATE TABLE interview_participants (
    session_id uuid NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES app_users(id),
    role varchar(16) NOT NULL CHECK (role IN ('MODERATOR','PARTICIPANT')),
    status varchar(16) NOT NULL DEFAULT 'INVITED' CHECK (status IN ('INVITED','WAITING','ADMITTED','REMOVED')),
    can_edit boolean NOT NULL DEFAULT false,
    can_publish boolean NOT NULL DEFAULT true,
    recording_consent boolean NOT NULL DEFAULT false,
    media_expires_at timestamptz,
    PRIMARY KEY (session_id,user_id)
);
CREATE INDEX interview_participants_user_idx ON interview_participants(user_id,session_id);
CREATE TABLE interview_chat (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES app_users(id),
    body varchar(2000) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX interview_chat_session_idx ON interview_chat(session_id,created_at);
CREATE TABLE interview_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES interview_sessions(id),
    actor_id uuid REFERENCES app_users(id),
    action varchar(80) NOT NULL,
    detail jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
);
