package com.prepPilot.core.service;

import com.prepPilot.core.dto.AptitudeAttemptResponse;
import com.prepPilot.core.dto.AptitudeExamSummary;
import com.prepPilot.core.dto.AptitudeAttemptResponse.ExamType;
import com.prepPilot.core.dto.AptitudeAttemptResponse.Phase;
import com.prepPilot.core.dto.AptitudePracticeQuestion;
import com.prepPilot.core.dto.CreateAptitudePracticeRequest;
import com.prepPilot.core.dto.AptitudeQuestionAction;
import com.prepPilot.core.dto.AptitudeQuestionProgress;
import com.prepPilot.core.dto.AptitudeQuestionProgress.Status;
import com.prepPilot.core.dto.StudentQuestionView;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.Exam;
import com.prepPilot.core.model.ExamAttempt;
import com.prepPilot.core.model.ExamQuestion;
import com.prepPilot.core.model.ExamAttemptStatus;
import com.prepPilot.core.model.AttemptAnswer;
import com.prepPilot.core.model.Question;
import com.prepPilot.core.model.QuestionOption;
import com.prepPilot.core.repository.ExamAttemptRepository;
import com.prepPilot.core.repository.ExamQuestionRepository;
import com.prepPilot.core.repository.ExamRepository;
import com.prepPilot.core.repository.QuestionRepository;
import com.prepPilot.core.repository.AttemptAnswerRepository;
import com.prepPilot.core.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.HashSet;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AptitudeExamService {
    private static final UUID DEMO_EXAM_ID = UUID.fromString("a2000000-0000-4000-8000-000000000001");
    private enum Completion { NONE, APTITUDE, CODING }

    private final ExamRepository exams;
    private final ExamQuestionRepository examQuestions;
    private final ExamAttemptRepository attempts;
    private final QuestionRepository questions;
    private final AttemptAnswerRepository answers;
    private final UserRepository users;
    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public List<AptitudeExamSummary> listPublished(UUID studentId) {
        Map<UUID, Boolean> assigned = new HashMap<>();
        jdbc.query("SELECT exam_id,notification_read_at FROM exam_student_assignments WHERE student_id=?",
                row -> { assigned.put(row.getObject(1, UUID.class), row.getObject(2) == null); }, studentId);
        List<Exam> published = exams.findAllByPublishedTrueOrderByTitleAscIdAsc().stream()
                .filter(exam -> !exam.isAssignedOnly() || assigned.containsKey(exam.getId()))
                .filter(exam -> !DEMO_EXAM_ID.equals(exam.getId()))
                .toList();
        Map<UUID, AptitudeExamSummary.AttemptSummary> studentAttempts = new HashMap<>();
        for (ExamAttempt attempt : attempts.findAllByStudentIdAndExamIdIn(
                studentId, published.stream().map(Exam::getId).toList())) {
            studentAttempts.put(attempt.getExamId(), new AptitudeExamSummary.AttemptSummary(
                    attempt.getId(), attempt.getStatus(),
                    assigned.containsKey(attempt.getExamId()) && attempt.getMarksReleasedAt() == null ? null : attempt.getScore()));
        }
        return published.stream()
                .map(exam -> new AptitudeExamSummary(exam.getId(), exam.getTitle(), exam.getDurationSeconds(),
                        examQuestions.countByExamId(exam.getId()), examQuestions.countByExamId(exam.getId()) + codingMax(exam.getId()), studentAttempts.get(exam.getId()), exam.isAssignedOnly(),
                        codingMax(exam.getId()) > 0 ? exam.getCodingDurationSeconds() : 0,
                        exam.getScheduledAt(), exam.getScheduledAt() != null && assigned.getOrDefault(exam.getId(), false),
                        exam.getClosesAt()))
                .toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AptitudeAttemptResponse startOrResume(UUID examId, UUID studentId) {
        Exam exam = exams.findByIdAndPublishedTrue(examId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Aptitude exam not found"));
        if (exam.isAssignedOnly() && !Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM exam_student_assignments WHERE exam_id=? AND student_id=?)",
                Boolean.class, examId, studentId))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Aptitude exam not found");
        }
        if (!Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM completed_student_profiles WHERE user_id=?)", Boolean.class, studentId))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Complete your student profile before starting a test");
        }
        if (exam.getScheduledAt() != null && Instant.now().isBefore(exam.getScheduledAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "This assessment has not opened yet");
        }
        if (exam.getClosesAt() != null && !Instant.now().isBefore(exam.getClosesAt())) {
            var existing = attempts.findByExamIdAndStudentId(examId, studentId)
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This assessment has closed"));
            return respond(existing, loadQuestions(examId), Instant.now(), Completion.NONE);
        }
        return openAttempt(exam, studentId, loadQuestions(examId));
    }

    public long unreadAssignments(UUID studentId) {
        return jdbc.queryForObject("""
                SELECT count(*) FROM exam_student_assignments a JOIN exams e ON e.id=a.exam_id
                WHERE a.student_id=? AND a.notification_read_at IS NULL AND e.published AND e.scheduled_at IS NOT NULL
                """, Long.class, studentId);
    }

    public void acknowledgeAssignment(UUID studentId, UUID examId) {
        jdbc.update("""
                UPDATE exam_student_assignments SET notification_read_at=now()
                WHERE student_id=? AND exam_id=? AND notification_read_at IS NULL
                """, studentId, examId);
    }

    @Transactional(readOnly = true)
    public List<AptitudePracticeQuestion> practiceCatalog() {
        return jdbc.query("""
                SELECT q.id, t.name, q.difficulty,
                       array_to_string(array_intersect.tags, ',') AS companies
                FROM questions q
                JOIN topics t ON t.id = q.topic_id
                CROSS JOIN LATERAL (
                    SELECT ARRAY(
                        SELECT tag FROM unnest(q.tags) AS source(tag)
                        WHERE tag IN ('tcs-nqt', 'cognizant', 'ltimindtree')
                        ORDER BY tag
                    ) AS tags
                ) AS array_intersect
                WHERE q.active AND q.source_key IS NOT NULL
                ORDER BY t.name, q.source_key
                """, (row, index) -> {
            String companies = row.getString("companies");
            return new AptitudePracticeQuestion(row.getObject("id", UUID.class), row.getString("name"),
                    row.getString("difficulty"),
                    companies.isEmpty() ? List.of() : List.of(companies.split(",")));
        });
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AptitudeAttemptResponse createPractice(CreateAptitudePracticeRequest request, UUID studentId) {
        List<UUID> ids = request.questionIds();
        if (new HashSet<>(ids).size() != ids.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select each question only once");
        }
        var catalogIds = practiceCatalog().stream().map(AptitudePracticeQuestion::id)
                .collect(java.util.stream.Collectors.toSet());
        if (!catalogIds.containsAll(ids)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "One or more questions are unavailable for practice");
        }
        List<Question> content = ids.stream().map(this::loadQuestion).toList();
        Exam exam = new Exam();
        exam.setTitle("Custom aptitude practice");
        exam.setDurationSeconds(request.durationMinutes() * 60);
        exam.setOwnerId(studentId);
        exams.save(exam);

        List<ExamQuestion> assignments = new ArrayList<>();
        for (UUID questionId : ids) {
            ExamQuestion assignment = new ExamQuestion();
            assignment.setExamId(exam.getId());
            assignment.setQuestionId(questionId);
            assignment.setSortOrder(assignments.size() + 1);
            assignments.add(assignment);
        }
        examQuestions.saveAllAndFlush(assignments);
        return openAttempt(exam, studentId, content);
    }

    private AptitudeAttemptResponse openAttempt(Exam exam, UUID studentId, List<Question> content) {
        UUID examId = exam.getId();
        if (content.isEmpty() || content.stream().anyMatch(question -> !isReady(question))) {
            throw unavailableExam();
        }

        Instant now = Instant.now();
        Instant deadline = limit(now.plusSeconds(exam.getDurationSeconds()), exam.getClosesAt());
        if (!deadline.isAfter(now)) throw new ApiException(HttpStatus.CONFLICT, "This assessment has closed");
        attempts.insertIfAbsent(examId, studentId, now, deadline);
        ExamAttempt attempt = attempts.findByExamIdAndStudentId(examId, studentId).orElseThrow();
        return respond(attempt, content, Instant.now(), Completion.NONE);
    }

    @Transactional
    public AptitudeAttemptResponse getAttempt(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        return respond(attempt, loadQuestions(attempt.getExamId()), Instant.now(), Completion.NONE);
    }

    @Transactional
    public AptitudeAttemptResponse submit(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        return respond(attempt, loadQuestions(attempt.getExamId()), Instant.now(), Completion.APTITUDE);
    }

    @Transactional
    public AptitudeAttemptResponse startCoding(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        Instant now = Instant.now();
        var exam = exams.findById(attempt.getExamId()).orElseThrow();
        if (exam.getClosesAt() != null && !now.isBefore(exam.getClosesAt())) {
            return respond(attempt, loadQuestions(attempt.getExamId()), now, Completion.NONE);
        }
        if (attempt.getStatus() == ExamAttemptStatus.IN_PROGRESS) {
            if (attempt.getAptitudeFinishedAt() == null) {
                throw new ApiException(HttpStatus.CONFLICT, "Finish aptitude before starting coding");
            }
            if (attempt.getCodingExpiresAt() == null) {
                attempt.setCodingExpiresAt(limit(now.plusSeconds(exam.getCodingDurationSeconds()), exam.getClosesAt())
                        .truncatedTo(java.time.temporal.ChronoUnit.MICROS));
            }
        }
        return respond(attempt, loadQuestions(attempt.getExamId()), now, Completion.NONE);
    }

    @Transactional
    public AptitudeAttemptResponse finishCoding(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        if (attempt.getStatus() == ExamAttemptStatus.IN_PROGRESS && attempt.getCodingExpiresAt() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Start the coding section first");
        }
        return respond(attempt, loadQuestions(attempt.getExamId()), Instant.now(), Completion.CODING);
    }

    @Transactional
    public AptitudeAttemptResponse updateQuestion(UUID attemptId, UUID studentId, UUID questionId,
                                                  AptitudeQuestionAction request) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        List<Question> content = loadQuestions(attempt.getExamId());
        Instant now = Instant.now();
        if (attempt.getStatus() != ExamAttemptStatus.IN_PROGRESS || attempt.getAptitudeFinishedAt() != null
                || !now.isBefore(attempt.getExpiresAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "Aptitude attempt is closed");
        }
        Question question = content.stream().filter(item -> item.getId().equals(questionId))
                .findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Question not in this exam"));

        boolean saving = request.action() == AptitudeQuestionAction.Action.SAVE;
        if (saving) {
            validateAnswer(question, request);
        } else if (request.optionId() != null || request.answerText() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only SAVE accepts an answer");
        }

        AttemptAnswer answer = answers.findByAttemptIdAndQuestionId(attemptId, questionId).orElseGet(AttemptAnswer::new);
        answer.setAttemptId(attemptId);
        answer.setQuestionId(questionId);
        switch (request.action()) {
            case VISIT -> { }
            case SAVE -> {
                answer.setSelectedOptionId(request.optionId());
                answer.setAnswerText(request.answerText() == null ? null : request.answerText().strip());
            }
            case CLEAR -> {
                answer.setSelectedOptionId(null);
                answer.setAnswerText(null);
            }
            case MARK_FOR_REVIEW -> answer.setMarkedForReview(true);
            case UNMARK_FOR_REVIEW -> answer.setMarkedForReview(false);
        }
        answers.save(answer);
        return respond(attempt, content, now, Completion.NONE);
    }

    private void validateAnswer(Question question, AptitudeQuestionAction request) {
        if (question.getCorrectText() != null) {
            if (request.optionId() != null || request.answerText() == null || request.answerText().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Enter an answer for this question");
            }
        } else if (request.answerText() != null || question.getOptions().stream()
                .noneMatch(option -> option.getId().equals(request.optionId()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select a valid option for this question");
        }
    }

    private ExamAttempt ownedAttempt(UUID attemptId, UUID studentId) {
        return attempts.findByIdAndStudentId(attemptId, studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Aptitude attempt not found"));
    }

    private List<Question> loadQuestions(UUID examId) {
        return examQuestions.findAllByExamIdOrderBySortOrderAsc(examId).stream()
                .map(assignment -> loadQuestion(assignment.getQuestionId()))
                .toList();
    }

    private Question loadQuestion(UUID questionId) {
        return questions.findWithOptionsById(questionId).orElseThrow(this::unavailableExam);
    }

    private boolean isReady(Question question) {
        if (!question.isActive()) return false;
        if (question.getCorrectText() != null) return question.getOptions().isEmpty();
        long correctCount = question.getOptions().stream().filter(QuestionOption::isCorrect).count();
        return question.getOptions().size() >= 2 && correctCount == 1;
    }

    private AptitudeAttemptResponse respond(ExamAttempt attempt, List<Question> content, Instant now,
                                            Completion completion) {
        Map<UUID, AttemptAnswer> byQuestion = new HashMap<>();
        for (AttemptAnswer answer : answers.findAllByAttemptId(attempt.getId())) {
            byQuestion.put(answer.getQuestionId(), answer);
        }
        Exam exam = exams.findById(attempt.getExamId()).orElseThrow();
        long codingMax = codingMax(attempt.getExamId());
        boolean aptitudeDone = completion == Completion.APTITUDE || !now.isBefore(attempt.getExpiresAt());
        boolean active = attempt.getStatus() == ExamAttemptStatus.IN_PROGRESS;
        if (active && codingMax > 0 && attempt.getAptitudeFinishedAt() == null && aptitudeDone) {
            attempt.setAptitudeFinishedAt(now);
        }
        Instant deadline = attempt.getCodingExpiresAt() == null ? attempt.getExpiresAt() : attempt.getCodingExpiresAt();
        boolean windowClosed = exam.getClosesAt() != null && !now.isBefore(exam.getClosesAt());
        boolean expired = windowClosed || !now.isBefore(deadline);
        boolean finalizeAptitudeOnly = codingMax == 0 && aptitudeDone;
        boolean finalizeCombined = attempt.getCodingExpiresAt() != null && (completion == Completion.CODING || expired);
        if (active && (windowClosed || finalizeAptitudeOnly || finalizeCombined)) {
            int score = 0;
            for (Question question : content) {
                AttemptAnswer answer = byQuestion.get(question.getId());
                if (answer != null && isCorrect(question, answer)) {
                    score++;
                }
            }
            var coding = jdbc.queryForObject("SELECT coalesce(sum(awarded_marks),0) FROM coding_attempt_best_marks WHERE attempt_id=?",
                    java.math.BigDecimal.class, attempt.getId());
            attempt.setScore(java.math.BigDecimal.valueOf(score).add(coding));
            attempt.setFinalizedAt(now);
            attempt.setStatus(expired ? ExamAttemptStatus.EXPIRED : ExamAttemptStatus.SUBMITTED);
            // Coding admission reads through JDBC, which does not flush JPA changes.
            // Make the closed state visible inside this transaction as well as after commit.
            attempts.flush();
        }

        List<AptitudeQuestionProgress> progress = new ArrayList<>();
        for (Question question : content) {
            AttemptAnswer answer = byQuestion.get(question.getId());
            UUID option = answer == null ? null : answer.getSelectedOptionId();
            String answerText = answer == null ? null : answer.getAnswerText();
            boolean marked = answer != null && answer.isMarkedForReview();
            Status status = Status.UNSEEN;
            if (marked) {
                status = Status.MARKED_FOR_REVIEW;
            } else if (option != null || answerText != null) {
                status = Status.ANSWERED;
            } else if (answer != null) {
                status = Status.UNANSWERED;
            }
            progress.add(new AptitudeQuestionProgress(progress.size() + 1, question.getId(), status, option, answerText, marked));
        }
        Phase phase = phase(attempt);
        long remaining = 0;
        if (phase == Phase.APTITUDE || phase == Phase.CODING) {
            Duration timeLeft = Duration.between(now, deadline);
            remaining = timeLeft.toSeconds() + (timeLeft.getNano() == 0 ? 0 : 1);
        }
        String candidateName = users.findById(attempt.getStudentId()).orElseThrow().getFullName();
        return new AptitudeAttemptResponse(attempt.getId(), attempt.getExamId(), attempt.getStatus(),
                attempt.getStartedAt(), deadline, now,
                content.stream().map(StudentQuestionView::from).toList(), candidateName, remaining,
                progress, attempt.getFinalizedAt(), exam.isAssignedOnly() && attempt.getMarksReleasedAt() == null ? null : attempt.getScore(),
                content.size() + codingMax, codingMax,
                examType(exam), phase, codingMax > 0 ? exam.getCodingDurationSeconds() : 0, exam.isAssignedOnly());
    }

    private Instant limit(Instant deadline, Instant closesAt) {
        return closesAt != null && closesAt.isBefore(deadline) ? closesAt : deadline;
    }

    private boolean isCorrect(Question question, AttemptAnswer answer) {
        if (question.getCorrectText() != null) {
            return question.getCorrectText().equalsIgnoreCase(answer.getAnswerText());
        }
        return question.getOptions().stream().anyMatch(option ->
                option.isCorrect() && option.getId().equals(answer.getSelectedOptionId()));
    }

    private long codingMax(UUID examId) {
        return jdbc.queryForObject("SELECT coalesce(sum(max_marks),0) FROM exam_coding_problems WHERE exam_id=?", Long.class, examId);
    }

    private Phase phase(ExamAttempt attempt) {
        if (attempt.getStatus() != ExamAttemptStatus.IN_PROGRESS) return Phase.FINISHED;
        if (attempt.getAptitudeFinishedAt() == null) return Phase.APTITUDE;
        return attempt.getCodingExpiresAt() == null ? Phase.CODING_READY : Phase.CODING;
    }

    private ExamType examType(Exam exam) {
        return exam.getOwnerId() == null && !DEMO_EXAM_ID.equals(exam.getId()) ? ExamType.TEST : ExamType.PRACTICE;
    }

    private ApiException unavailableExam() {
        return new ApiException(HttpStatus.CONFLICT, "Aptitude exam is not ready to start");
    }
}

