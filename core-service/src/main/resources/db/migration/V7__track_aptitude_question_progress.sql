ALTER TABLE attempt_answers
    ALTER COLUMN selected_option_id DROP NOT NULL,
    ADD COLUMN marked_for_review BOOLEAN NOT NULL DEFAULT FALSE;
