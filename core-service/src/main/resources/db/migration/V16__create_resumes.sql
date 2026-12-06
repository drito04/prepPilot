CREATE TABLE resumes (
    user_id UUID PRIMARY KEY
        REFERENCES app_users(id) ON DELETE CASCADE,

    resume_data JSONB NOT NULL DEFAULT '{}'::jsonb,

    version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_resume_data_object
        CHECK (jsonb_typeof(resume_data) = 'object')
);
