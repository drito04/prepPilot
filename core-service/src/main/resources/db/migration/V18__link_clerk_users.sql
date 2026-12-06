ALTER TABLE app_users ADD COLUMN clerk_user_id VARCHAR(255) UNIQUE;
ALTER TABLE app_users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE app_users ADD CONSTRAINT ck_users_auth_identity
    CHECK (password_hash IS NOT NULL OR clerk_user_id IS NOT NULL);
