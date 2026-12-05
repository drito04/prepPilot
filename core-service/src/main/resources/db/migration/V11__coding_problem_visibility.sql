-- Preserve every existing problem's current practice and assessment eligibility.
ALTER TABLE coding_problems ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'BOTH'
    CHECK (visibility IN ('PRACTICE', 'ASSESSMENT_ONLY', 'BOTH'));
