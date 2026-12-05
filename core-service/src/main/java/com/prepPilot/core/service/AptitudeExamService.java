package com.prepPilot.core.service;

import com.prepPilot.core.dto.AptitudeAttemptResponse;
import com.prepPilot.core.dto.AptitudeExamSummary;
import com.prepPilot.core.dto.AptitudeAttemptResponse.ExamType;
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
    private final ExamRepository exams;
    private final ExamQuestionRepository examQuestions;
    private final ExamAttemptRepository attempts;
    private final QuestionRepository questions;
    private final AttemptAnswerRepository answers;
    private final UserRepository users;
    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public List<AptitudeExamSummary> listPublished(UUID studentId) {
        List<Exam> published = exams.findAllByPublishedTrueOrderByTitleAscIdAsc().stream()
                .filter(exam -> !DEMO_EXAM_ID.equals(exam.getId()))
                .toList();
        Map<UUID, AptitudeExamSummary.AttemptSummary> studentAttempts = new HashMap<>();
        for (ExamAttempt attempt : attempts.findAllByStudentIdAndExamIdIn(
                studentId, published.stream().map(Exam::getId).toList())) {
            studentAttempts.put(attempt.getExamId(), new AptitudeExamSummary.AttemptSummary(
                    attempt.getId(), attempt.getStatus(), attempt.getScore()));
        }
        return published.stream()
                .map(exam -> new AptitudeExamSummary(exam.getId(), exam.getTitle(), exam.getDurationSeconds(),
                        examQuestions.countByExamId(exam.getId()), examQuestions.countByExamId(exam.getId()) + codingMax(exam.getId()), studentAttempts.get(exam.getId())))
                .toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AptitudeAttemptResponse startOrResume(UUID examId, UUID studentId) {
        Exam exam = exams.findByIdAndPublishedTrue(examId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Aptitude exam not found"));
        return openAttempt(exam, studentId, loadQuestions(examId));
    }

    @Transactional(readOnly = true)
    public List<AptitudePracticeQuestion> practiceCatalog() {
        return jdbc.query("""
                SELECT q.id, t.name, q.difficulty, q.statement,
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
                    row.getString("difficulty"), row.getString("statement"),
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
        attempts.insertIfAbsent(examId, studentId, now, now.plusSeconds(exam.getDurationSeconds()));
        ExamAttempt attempt = attempts.findByExamIdAndStudentId(examId, studentId).orElseThrow();
        return respond(attempt, content, Instant.now(), false);
    }

    @Transactional
    public AptitudeAttemptResponse getAttempt(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        return respond(attempt, loadQuestions(attempt.getExamId()), Instant.now(), false);
    }

    @Transactional
    public AptitudeAttemptResponse submit(UUID attemptId, UUID studentId) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        return respond(attempt, loadQuestions(attempt.getExamId()), Instant.now(), true);
    }

    @Transactional
    public AptitudeAttemptResponse updateQuestion(UUID attemptId, UUID studentId, UUID questionId,
                                                  AptitudeQuestionAction request) {
        ExamAttempt attempt = ownedAttempt(attemptId, studentId);
        List<Question> content = loadQuestions(attempt.getExamId());
        Instant now = Instant.now();
        if (attempt.getStatus() != ExamAttemptStatus.IN_PROGRESS || !now.isBefore(attempt.getExpiresAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "Aptitude attempt is closed");
        }
        Question question = content.stream().filter(item -> item.getId().equals(questionId))
                .findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Question not in this exam"));

        boolean saving = request.action() == AptitudeQuestionAction.Action.SAVE;
        if (saving && question.getOptions().stream().noneMatch(option -> option.getId().equals(request.optionId()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select a valid option for this question");
        }
        if (!saving && request.optionId() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only SAVE accepts an optionId");
        }

        AttemptAnswer answer = answers.findByAttemptIdAndQuestionId(attemptId, questionId).orElseGet(AttemptAnswer::new);
        answer.setAttemptId(attemptId);
        answer.setQuestionId(questionId);
        switch (request.action()) {
            case VISIT -> { }
            case SAVE -> answer.setSelectedOptionId(request.optionId());
            case CLEAR -> answer.setSelectedOptionId(null);
            case MARK_FOR_REVIEW -> answer.setMarkedForReview(true);
            case UNMARK_FOR_REVIEW -> answer.setMarkedForReview(false);
        }
        answers.save(answer);
        return respond(attempt, content, now, false);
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
        long correctCount = question.getOptions().stream().filter(QuestionOption::isCorrect).count();
        return question.isActive() && question.getOptions().size() >= 2 && correctCount == 1;
    }

    private AptitudeAttemptResponse respond(ExamAttempt attempt, List<Question> content, Instant now,
                                            boolean submit) {
        Map<UUID, AttemptAnswer> byQuestion = new HashMap<>();
        for (AttemptAnswer answer : answers.findAllByAttemptId(attempt.getId())) {
            byQuestion.put(answer.getQuestionId(), answer);
        }
        boolean expired = !now.isBefore(attempt.getExpiresAt());
        if (attempt.getStatus() == ExamAttemptStatus.IN_PROGRESS && (submit || expired)) {
            int score = 0;
            for (Question question : content) {
                AttemptAnswer answer = byQuestion.get(question.getId());
                if (answer != null && question.getOptions().stream().anyMatch(option ->
                        option.isCorrect() && option.getId().equals(answer.getSelectedOptionId()))) {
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
            boolean marked = answer != null && answer.isMarkedForReview();
            Status status = Status.UNSEEN;
            if (marked) {
                status = Status.MARKED_FOR_REVIEW;
            } else if (option != null) {
                status = Status.ANSWERED;
            } else if (answer != null) {
                status = Status.UNANSWERED;
            }
            progress.add(new AptitudeQuestionProgress(progress.size() + 1, question.getId(), status, option, marked));
        }
        long remaining = 0;
        if (attempt.getStatus() == ExamAttemptStatus.IN_PROGRESS) {
            Duration timeLeft = Duration.between(now, attempt.getExpiresAt());
            remaining = timeLeft.toSeconds() + (timeLeft.getNano() == 0 ? 0 : 1);
        }
        String candidateName = users.findById(attempt.getStudentId()).orElseThrow().getFullName();
        long codingMax = codingMax(attempt.getExamId());
        return new AptitudeAttemptResponse(attempt.getId(), attempt.getExamId(), attempt.getStatus(),
                attempt.getStartedAt(), attempt.getExpiresAt(), now,
                content.stream().map(StudentQuestionView::from).toList(), candidateName, remaining,
                progress, attempt.getFinalizedAt(), attempt.getScore(), content.size() + codingMax, codingMax,
                examType(attempt.getExamId()));
    }

    private long codingMax(UUID examId) {
        return jdbc.queryForObject("SELECT coalesce(sum(max_marks),0) FROM exam_coding_problems WHERE exam_id=?", Long.class, examId);
    }

    private ExamType examType(UUID examId) {
        Exam exam = exams.findById(examId).orElseThrow();
        return exam.getOwnerId() == null && !DEMO_EXAM_ID.equals(examId) ? ExamType.TEST : ExamType.PRACTICE;
    }

    private ApiException unavailableExam() {
        return new ApiException(HttpStatus.CONFLICT, "Aptitude exam is not ready to start");
    }
}
