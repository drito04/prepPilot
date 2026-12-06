--
-- PostgreSQL database dump
--

\restrict LpaILdisCtz5sjQPvpZfbQSW633yfYUWmxXrVuqEkPDgdMXsSQQ88XQuIwEk4Aa

-- Dumped from database version 16.16 (Debian 16.16-1.pgdg13+1)
-- Dumped by pg_dump version 16.16 (Debian 16.16-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(100) NOT NULL,
    full_name character varying(120) NOT NULL,
    role character varying(20) NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    CONSTRAINT app_users_role_check CHECK (((role)::text = ANY ((ARRAY['STUDENT'::character varying, 'INTERVIEWER'::character varying, 'ADMIN'::character varying])::text[])))
);


--
-- Name: attempt_answers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attempt_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    attempt_id uuid NOT NULL,
    question_id uuid NOT NULL,
    selected_option_id uuid,
    marked_for_review boolean DEFAULT false NOT NULL,
    answer_text character varying(500),
    CONSTRAINT ck_one_answer_format CHECK (((selected_option_id IS NULL) OR (answer_text IS NULL)))
);


--
-- Name: code_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.code_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    language text NOT NULL,
    source_code text NOT NULL,
    verdict text NOT NULL,
    tests_passed integer NOT NULL,
    tests_total integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    runtime_ms integer,
    compile_output text,
    attempt_id uuid,
    max_marks integer,
    awarded_marks numeric GENERATED ALWAYS AS (round((((max_marks)::numeric * (tests_passed)::numeric) / (NULLIF(tests_total, 0))::numeric), 2)) STORED,
    CONSTRAINT code_submissions_check CHECK (((tests_passed >= 0) AND (tests_passed <= tests_total))),
    CONSTRAINT code_submissions_max_marks_check CHECK ((max_marks > 0)),
    CONSTRAINT coding_exam_marks_context CHECK ((((attempt_id IS NULL) AND (max_marks IS NULL)) OR ((attempt_id IS NOT NULL) AND (max_marks IS NOT NULL) AND (tests_total > 0))))
);


--
-- Name: coding_attempt_best_marks; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.coding_attempt_best_marks AS
 SELECT attempt_id,
    problem_id,
    max(awarded_marks) AS awarded_marks
   FROM public.code_submissions
  WHERE (attempt_id IS NOT NULL)
  GROUP BY attempt_id, problem_id;


--
-- Name: coding_problems; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coding_problems (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    topic_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    statement text NOT NULL,
    constraints_text text,
    difficulty character varying(10) NOT NULL,
    time_limit_ms integer DEFAULT 2000 NOT NULL,
    memory_limit_mb integer DEFAULT 256 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    visibility character varying(20) DEFAULT 'BOTH'::character varying NOT NULL,
    company character varying(100),
    CONSTRAINT coding_problems_difficulty_check CHECK (((difficulty)::text = ANY ((ARRAY['EASY'::character varying, 'MEDIUM'::character varying, 'HARD'::character varying])::text[]))),
    CONSTRAINT coding_problems_memory_limit_mb_check CHECK (((memory_limit_mb >= 16) AND (memory_limit_mb <= 512))),
    CONSTRAINT coding_problems_time_limit_ms_check CHECK (((time_limit_ms >= 100) AND (time_limit_ms <= 10000))),
    CONSTRAINT coding_problems_visibility_check CHECK (((visibility)::text = ANY ((ARRAY['PRACTICE'::character varying, 'ASSESSMENT_ONLY'::character varying, 'BOTH'::character varying])::text[])))
);


--
-- Name: student_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profiles (
    user_id uuid NOT NULL,
    branch character varying(80),
    graduation_year integer,
    cgpa numeric(4,2),
    target_company_type character varying(30),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    roll_number character varying(64),
    tenth_marks numeric(5,2),
    twelfth_marks numeric(5,2),
    resume_pdf bytea,
    photo bytea,
    photo_type character varying(20),
    CONSTRAINT student_profiles_cgpa_check CHECK (((cgpa >= (0)::numeric) AND (cgpa <= (10)::numeric))),
    CONSTRAINT student_profiles_tenth_marks_check CHECK (((tenth_marks >= (0)::numeric) AND (tenth_marks <= (100)::numeric))),
    CONSTRAINT student_profiles_twelfth_marks_check CHECK (((twelfth_marks >= (0)::numeric) AND (twelfth_marks <= (100)::numeric)))
);


--
-- Name: completed_student_profiles; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.completed_student_profiles AS
 SELECT user_id
   FROM public.student_profiles
  WHERE ((NULLIF(btrim((branch)::text), ''::text) IS NOT NULL) AND (cgpa IS NOT NULL) AND (roll_number IS NOT NULL) AND (tenth_marks IS NOT NULL) AND (twelfth_marks IS NOT NULL) AND (resume_pdf IS NOT NULL) AND (photo IS NOT NULL));


--
-- Name: exam_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    student_id uuid NOT NULL,
    started_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    finalized_at timestamp with time zone,
    status character varying(20) DEFAULT 'IN_PROGRESS'::character varying NOT NULL,
    score numeric,
    aptitude_finished_at timestamp with time zone,
    coding_expires_at timestamp with time zone,
    CONSTRAINT ck_coding_phase_dates CHECK (((coding_expires_at IS NULL) OR ((aptitude_finished_at IS NOT NULL) AND (coding_expires_at > aptitude_finished_at)))),
    CONSTRAINT exam_attempts_check CHECK ((expires_at > started_at)),
    CONSTRAINT exam_attempts_check1 CHECK (((((status)::text = 'IN_PROGRESS'::text) AND (finalized_at IS NULL) AND (score IS NULL)) OR (((status)::text = ANY (ARRAY[('SUBMITTED'::character varying)::text, ('EXPIRED'::character varying)::text])) AND (finalized_at IS NOT NULL) AND (score IS NOT NULL)))),
    CONSTRAINT exam_attempts_score_check CHECK ((score >= (0)::numeric))
);


--
-- Name: exam_coding_problems; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_coding_problems (
    exam_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    max_marks integer NOT NULL,
    CONSTRAINT exam_coding_problems_max_marks_check CHECK ((max_marks > 0))
);


--
-- Name: exam_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    question_id uuid NOT NULL,
    sort_order integer NOT NULL,
    CONSTRAINT exam_questions_sort_order_check CHECK ((sort_order > 0))
);


--
-- Name: exam_student_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_student_assignments (
    exam_id uuid NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid
);


--
-- Name: exams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(200) NOT NULL,
    duration_seconds integer NOT NULL,
    published boolean DEFAULT false NOT NULL,
    owner_id uuid,
    assigned_only boolean DEFAULT false NOT NULL,
    coding_duration_seconds integer DEFAULT 1800 NOT NULL,
    CONSTRAINT ck_private_exam_unpublished CHECK (((owner_id IS NULL) OR (published = false))),
    CONSTRAINT exams_coding_duration_seconds_check CHECK ((coding_duration_seconds > 0)),
    CONSTRAINT exams_duration_seconds_check CHECK ((duration_seconds > 0))
);


--
-- Name: flyway_schema_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flyway_schema_history (
    installed_rank integer NOT NULL,
    version character varying(50),
    description character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    script character varying(1000) NOT NULL,
    checksum integer,
    installed_by character varying(100) NOT NULL,
    installed_on timestamp without time zone DEFAULT now() NOT NULL,
    execution_time integer NOT NULL,
    success boolean NOT NULL
);


--
-- Name: otp_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    purpose character varying(30) NOT NULL,
    code_hash character varying(100) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT otp_codes_purpose_check CHECK (((purpose)::text = ANY ((ARRAY['EMAIL_VERIFICATION'::character varying, 'PASSWORD_RESET'::character varying])::text[])))
);


--
-- Name: question_options; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.question_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_id uuid NOT NULL,
    sort_order integer NOT NULL,
    body text NOT NULL,
    is_correct boolean DEFAULT false NOT NULL,
    CONSTRAINT question_options_sort_order_check CHECK ((sort_order > 0))
);


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    topic_id uuid NOT NULL,
    statement text NOT NULL,
    difficulty character varying(10) NOT NULL,
    explanation text,
    active boolean DEFAULT true NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source_key character varying(100),
    tags text[] DEFAULT ARRAY[]::text[] NOT NULL,
    correct_text character varying(500),
    company character varying(100),
    CONSTRAINT ck_fill_answer_nonblank CHECK (((correct_text IS NULL) OR (btrim((correct_text)::text) <> ''::text))),
    CONSTRAINT questions_difficulty_check CHECK (((difficulty)::text = ANY ((ARRAY['EASY'::character varying, 'MEDIUM'::character varying, 'HARD'::character varying])::text[])))
);


--
-- Name: test_cases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.test_cases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    problem_id uuid NOT NULL,
    sort_order integer NOT NULL,
    input_data text NOT NULL,
    expected_output text NOT NULL,
    is_hidden boolean DEFAULT true NOT NULL,
    CONSTRAINT test_cases_sort_order_check CHECK ((sort_order > 0))
);


--
-- Name: topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    category character varying(20) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT topics_category_check CHECK (((category)::text = ANY ((ARRAY['QUANT'::character varying, 'LOGICAL'::character varying, 'VERBAL'::character varying, 'TECHNICAL'::character varying, 'CODING'::character varying])::text[])))
);


--
-- Name: app_users app_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_users
    ADD CONSTRAINT app_users_pkey PRIMARY KEY (id);


--
-- Name: attempt_answers attempt_answers_attempt_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_attempt_id_question_id_key UNIQUE (attempt_id, question_id);


--
-- Name: attempt_answers attempt_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_pkey PRIMARY KEY (id);


--
-- Name: code_submissions code_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_pkey PRIMARY KEY (id);


--
-- Name: coding_problems coding_problems_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coding_problems
    ADD CONSTRAINT coding_problems_pkey PRIMARY KEY (id);


--
-- Name: exam_attempts exam_attempts_exam_id_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_attempts
    ADD CONSTRAINT exam_attempts_exam_id_student_id_key UNIQUE (exam_id, student_id);


--
-- Name: exam_attempts exam_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_attempts
    ADD CONSTRAINT exam_attempts_pkey PRIMARY KEY (id);


--
-- Name: exam_coding_problems exam_coding_problems_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_coding_problems
    ADD CONSTRAINT exam_coding_problems_pkey PRIMARY KEY (exam_id, problem_id);


--
-- Name: exam_questions exam_questions_exam_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_exam_id_question_id_key UNIQUE (exam_id, question_id);


--
-- Name: exam_questions exam_questions_exam_id_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_exam_id_sort_order_key UNIQUE (exam_id, sort_order);


--
-- Name: exam_questions exam_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_pkey PRIMARY KEY (id);


--
-- Name: exam_student_assignments exam_student_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_student_assignments
    ADD CONSTRAINT exam_student_assignments_pkey PRIMARY KEY (exam_id, student_id);


--
-- Name: exams exams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);


--
-- Name: flyway_schema_history flyway_schema_history_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flyway_schema_history
    ADD CONSTRAINT flyway_schema_history_pk PRIMARY KEY (installed_rank);


--
-- Name: otp_codes otp_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_pkey PRIMARY KEY (id);


--
-- Name: question_options question_options_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT question_options_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: questions questions_source_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_source_key_key UNIQUE (source_key);


--
-- Name: student_profiles student_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_pkey PRIMARY KEY (user_id);


--
-- Name: test_cases test_cases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.test_cases
    ADD CONSTRAINT test_cases_pkey PRIMARY KEY (id);


--
-- Name: topics topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topics
    ADD CONSTRAINT topics_pkey PRIMARY KEY (id);


--
-- Name: question_options uq_question_options_order; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT uq_question_options_order UNIQUE (question_id, sort_order);


--
-- Name: question_options uq_question_options_question_id_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT uq_question_options_question_id_id UNIQUE (question_id, id);


--
-- Name: test_cases uq_test_cases_order; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.test_cases
    ADD CONSTRAINT uq_test_cases_order UNIQUE (problem_id, sort_order);


--
-- Name: flyway_schema_history_s_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history USING btree (success);


--
-- Name: idx_code_attempt_problem; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_code_attempt_problem ON public.code_submissions USING btree (attempt_id, problem_id) WHERE (attempt_id IS NOT NULL);


--
-- Name: idx_coding_problems_topic_difficulty; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_coding_problems_topic_difficulty ON public.coding_problems USING btree (topic_id, difficulty);


--
-- Name: idx_otp_user_purpose_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_user_purpose_created ON public.otp_codes USING btree (user_id, purpose, created_at DESC);


--
-- Name: idx_questions_topic_difficulty; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_topic_difficulty ON public.questions USING btree (topic_id, difficulty);


--
-- Name: idx_submissions_student_problem; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_submissions_student_problem ON public.code_submissions USING btree (user_id, problem_id, created_at DESC);


--
-- Name: ix_exam_assignments_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_exam_assignments_student ON public.exam_student_assignments USING btree (student_id, exam_id);


--
-- Name: uq_question_one_correct; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_question_one_correct ON public.question_options USING btree (question_id) WHERE is_correct;


--
-- Name: uq_topics_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_topics_name ON public.topics USING btree (lower((name)::text));


--
-- Name: uq_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_users_email ON public.app_users USING btree (lower((email)::text));


--
-- Name: attempt_answers attempt_answers_attempt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.exam_attempts(id);


--
-- Name: attempt_answers attempt_answers_question_id_selected_option_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_question_id_selected_option_id_fkey FOREIGN KEY (question_id, selected_option_id) REFERENCES public.question_options(question_id, id);


--
-- Name: code_submissions code_submissions_attempt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.exam_attempts(id);


--
-- Name: code_submissions code_submissions_problem_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES public.coding_problems(id);


--
-- Name: code_submissions code_submissions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: coding_problems coding_problems_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coding_problems
    ADD CONSTRAINT coding_problems_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: coding_problems coding_problems_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coding_problems
    ADD CONSTRAINT coding_problems_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.topics(id) ON DELETE RESTRICT;


--
-- Name: exam_attempts exam_attempts_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_attempts
    ADD CONSTRAINT exam_attempts_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id);


--
-- Name: exam_attempts exam_attempts_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_attempts
    ADD CONSTRAINT exam_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.app_users(id);


--
-- Name: exam_coding_problems exam_coding_problems_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_coding_problems
    ADD CONSTRAINT exam_coding_problems_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id);


--
-- Name: exam_coding_problems exam_coding_problems_problem_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_coding_problems
    ADD CONSTRAINT exam_coding_problems_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES public.coding_problems(id);


--
-- Name: exam_questions exam_questions_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id);


--
-- Name: exam_questions exam_questions_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id);


--
-- Name: exam_student_assignments exam_student_assignments_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_student_assignments
    ADD CONSTRAINT exam_student_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: exam_student_assignments exam_student_assignments_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_student_assignments
    ADD CONSTRAINT exam_student_assignments_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_student_assignments exam_student_assignments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_student_assignments
    ADD CONSTRAINT exam_student_assignments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: exams exams_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.app_users(id) ON DELETE RESTRICT;


--
-- Name: otp_codes otp_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: question_options question_options_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT question_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: questions questions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.app_users(id) ON DELETE SET NULL;


--
-- Name: questions questions_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.topics(id) ON DELETE RESTRICT;


--
-- Name: student_profiles student_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.app_users(id) ON DELETE CASCADE;


--
-- Name: test_cases test_cases_problem_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.test_cases
    ADD CONSTRAINT test_cases_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES public.coding_problems(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict LpaILdisCtz5sjQPvpZfbQSW633yfYUWmxXrVuqEkPDgdMXsSQQ88XQuIwEk4Aa
