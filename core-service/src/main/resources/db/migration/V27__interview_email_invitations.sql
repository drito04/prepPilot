CREATE TABLE interview_invitations (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
    email varchar(255) NOT NULL CHECK (email = lower(email)),
    role varchar(16) NOT NULL CHECK (role IN ('MODERATOR','PARTICIPANT')),
    claimed_user_id uuid REFERENCES app_users(id),
    delivery_status varchar(16) NOT NULL DEFAULT 'PENDING'
        CHECK (delivery_status IN ('PENDING','SENT','FAILED')),
    attempts integer NOT NULL DEFAULT 0,
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(session_id,email)
);
CREATE INDEX interview_invitation_email_idx ON interview_invitations(email) WHERE claimed_user_id IS NULL;
