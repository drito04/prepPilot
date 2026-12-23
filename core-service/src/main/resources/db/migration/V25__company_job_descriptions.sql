CREATE TABLE company_jobs (
    id UUID PRIMARY KEY,
    company VARCHAR(200) NOT NULL CHECK (length(trim(company)) > 0),
    title VARCHAR(200) NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT NOT NULL CHECK (length(description) BETWEEN 20 AND 20000),
    aptitude_weight DOUBLE PRECISION NOT NULL CHECK (aptitude_weight BETWEEN 0 AND 1),
    coding_weight DOUBLE PRECISION NOT NULL CHECK (coding_weight BETWEEN 0 AND 1),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (aptitude_weight + coding_weight > 0)
);
