ALTER TABLE exams ADD COLUMN owner_id UUID REFERENCES app_users(id) ON DELETE RESTRICT;

ALTER TABLE exams ADD CONSTRAINT ck_private_exam_unpublished
    CHECK (owner_id IS NULL OR published = FALSE);
