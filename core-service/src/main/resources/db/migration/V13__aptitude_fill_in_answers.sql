ALTER TABLE questions
    ADD COLUMN correct_text VARCHAR(500),
    ADD COLUMN company VARCHAR(100),
    ADD CONSTRAINT ck_fill_answer_nonblank CHECK (correct_text IS NULL OR btrim(correct_text) <> '');

ALTER TABLE attempt_answers
    ADD COLUMN answer_text VARCHAR(500),
    ADD CONSTRAINT ck_one_answer_format CHECK (selected_option_id IS NULL OR answer_text IS NULL);

ALTER TABLE coding_problems ADD COLUMN company VARCHAR(100);

