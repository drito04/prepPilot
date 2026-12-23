CREATE TABLE interview_proctor_events (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    client_event_id uuid NOT NULL,
    event_type varchar(40) NOT NULL CHECK (event_type IN (
        'ATTENTION_LOST','CONNECTION_INTERRUPTED','NAVIGATION_ATTEMPT','LEAVE_REQUEST','MODERATOR_WARNING'
    )),
    signals jsonb NOT NULL DEFAULT '[]',
    detail jsonb NOT NULL DEFAULT '{}',
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    duration_ms integer CHECK (duration_ms IS NULL OR duration_ms BETWEEN 0 AND 3600000),
    violation_count integer NOT NULL DEFAULT 1 CHECK (violation_count >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT interview_proctor_participant_fk FOREIGN KEY (session_id,user_id)
        REFERENCES interview_participants(session_id,user_id) ON DELETE CASCADE,
    CONSTRAINT interview_proctor_client_event_uq UNIQUE (session_id,user_id,client_event_id)
);
CREATE INDEX interview_proctor_session_idx ON interview_proctor_events(session_id,started_at,id);

CREATE TABLE interview_questions (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
    prompt varchar(4000) NOT NULL,
    position integer NOT NULL CHECK (position >= 0),
    assigned_by uuid NOT NULL REFERENCES app_users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(session_id,position)
);
CREATE INDEX interview_questions_session_idx ON interview_questions(session_id,position);
