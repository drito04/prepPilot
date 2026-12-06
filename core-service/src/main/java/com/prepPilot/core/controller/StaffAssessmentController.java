package com.prepPilot.core.controller;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.Difficulty;
import com.prepPilot.core.security.AuthPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/staff/assessments")
@PreAuthorize("hasAnyRole('ADMIN','INTERVIEWER')")
@RequiredArgsConstructor
public class StaffAssessmentController {
    private final JdbcTemplate jdbc;

    public record BankItem(UUID id, String topic, String difficulty, String company, String label,
                           boolean assignable, List<String> tags) {}
    public record Topic(UUID id, String name, String category) {}
    public record Bank(List<BankItem> aptitude, List<BankItem> coding, List<Topic> topics) {}
    public record Aptitude(@NotNull UUID topicId, @NotNull Difficulty difficulty,
                           @NotBlank @Size(max=8000) String statement,
                           @NotNull @Size(max=8) List<@NotBlank @Size(max=2000) String> options,
                           @Min(1) Integer correctOption,
                           @Size(max=500) String correctText,
                           @Size(max=100) String company,
                           @Size(max=8000) String explanation) {}
    public record TestCase(@NotNull @Size(max=16000) String input,
                           @NotNull @Size(max=16000) String expectedOutput, @NotNull Boolean hidden) {}
    public record Coding(@NotNull UUID topicId, @NotNull Difficulty difficulty,
                         @NotBlank @Size(max=200) String title, @NotBlank @Size(max=16000) String statement,
                         @Size(max=100) String company, @Size(max=8000) String constraints, @NotNull @Size(min=2,max=25) List<@NotNull @Valid TestCase> cases,
                         @Min(1) @Max(1000) Integer maxMarks) {}
    public record Create(@NotBlank @Size(max=200) String title, @NotNull @Min(1) @Max(180) Integer durationMinutes,
                         @Future(message="must be in the future, or leave it blank to open now") java.time.Instant scheduledAt,
                         @NotNull(message="is required") @Future(message="must be in the future") java.time.Instant closesAt,
                         @Min(1) @Max(180) Integer codingDurationMinutes,
                         Map<@NotNull UUID, @NotNull @Min(1) @Max(1000) Integer> codingMarks,
                         @NotNull @Size(min=1,max=500) List<@NotNull UUID> studentIds,
                         @NotNull @Size(max=250) List<@NotNull UUID> aptitudeIds,
                         @NotNull @Size(max=25) List<@NotNull UUID> codingIds,
                         @NotNull @Size(max=250) List<@NotNull @Valid Aptitude> customAptitude,
                         @NotNull @Size(max=25) List<@NotNull @Valid Coding> customCoding) {}
    public record Created(UUID id, int assignedCount) {}

    @GetMapping("/bank")
    public Bank bank() {
        return new Bank(jdbc.query("""
                SELECT q.id,t.name,q.difficulty,coalesce(q.company,
                    nullif(concat_ws(', ',
                        CASE WHEN 'tcs-nqt'=ANY(q.tags) THEN 'TCS NQT' END,
                        CASE WHEN 'cognizant'=ANY(q.tags) THEN 'Cognizant' END,
                        CASE WHEN 'ltimindtree'=ANY(q.tags) THEN 'LTIMindtree' END), '')),q.statement,TRUE
                FROM questions q JOIN topics t ON t.id=q.topic_id
                WHERE q.active AND (q.correct_text IS NOT NULL OR
                    ((SELECT count(*) FROM question_options o WHERE o.question_id=q.id) >= 2
                    AND EXISTS (SELECT 1 FROM question_options o WHERE o.question_id=q.id AND o.is_correct)))
                ORDER BY t.name,q.difficulty,q.id
                """, (r,i) -> bankItem(r, false)),
                jdbc.query("""
                SELECT p.id,t.name,p.difficulty,p.company,p.title,TRUE,p.statement
                FROM coding_problems p JOIN topics t ON t.id=p.topic_id
                WHERE p.active AND p.visibility IN ('BOTH','ASSESSMENT_ONLY')
                    AND EXISTS (SELECT 1 FROM test_cases c WHERE c.problem_id=p.id AND NOT c.is_hidden)
                ORDER BY lower(p.title),p.id
                """, (r,i) -> bankItem(r, true)),
                jdbc.query("SELECT id,name,category FROM topics ORDER BY category,name",
                        (r,i) -> new Topic(r.getObject(1,UUID.class),r.getString(2),r.getString(3))));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Created create(@AuthenticationPrincipal AuthPrincipal staff, @Valid @RequestBody Create request) {
        java.time.Instant opensAt = request.scheduledAt() == null ? java.time.Instant.now() : request.scheduledAt();
        if (!request.closesAt().isAfter(opensAt)) {
            throw bad("The closing time must be after the scheduled start");
        }
        Bank bank = bank();
        validateIds(request.aptitudeIds(), bank.aptitude(), "aptitude");
        validateIds(request.codingIds(), bank.coding(), "coding");
        Map<UUID, Integer> marks = request.codingMarks() == null ? Map.of() : request.codingMarks();
        if (!new HashSet<>(request.codingIds()).containsAll(marks.keySet())) throw bad("Marks must match selected coding problems");
        int aptitudeCount = request.aptitudeIds().size() + request.customAptitude().size();
        int codingCount = request.codingIds().size() + request.customCoding().size();
        if (aptitudeCount < 1 || aptitudeCount > 250 || codingCount < 1 || codingCount > 25) {
            throw bad("Select 1–250 aptitude questions and 1–25 coding problems");
        }

        var students = new HashSet<>(request.studentIds());
        if (students.size() != request.studentIds().size()) throw bad("Duplicate student IDs");
        for (UUID id : students) {
            Boolean eligible = jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM completed_student_profiles p JOIN app_users u ON u.id=p.user_id
                        WHERE p.user_id=? AND u.role='STUDENT' AND u.enabled)
                    """, Boolean.class, id);
            if (!Boolean.TRUE.equals(eligible)) throw bad("Every selected student needs a complete profile");
        }

        UUID exam = UUID.randomUUID();
        int codingMinutes = request.codingDurationMinutes() == null ? 30 : request.codingDurationMinutes();
        jdbc.update("""
                INSERT INTO exams(id,title,duration_seconds,coding_duration_seconds,published,assigned_only,scheduled_at,closes_at)
                VALUES(?,?,?,?,TRUE,TRUE,?,?)
                """, exam, request.title().strip(), request.durationMinutes() * 60, codingMinutes * 60,
                databaseTime(opensAt), databaseTime(request.closesAt()));
        int order = 0;
        for (UUID id : request.aptitudeIds()) assignQuestion(exam, id, ++order);
        for (Aptitude item : request.customAptitude()) assignQuestion(exam, createQuestion(staff.userId(), item), ++order);
        for (UUID id : request.codingIds()) assignCoding(exam, id, marks.getOrDefault(id, 10));
        for (Coding item : request.customCoding()) assignCoding(exam, createCoding(staff.userId(), item), item.maxMarks() == null ? 10 : item.maxMarks());
        for (UUID student : request.studentIds()) {
            jdbc.update("INSERT INTO exam_student_assignments(exam_id,student_id,assigned_by) VALUES(?,?,?)",
                    exam, student, staff.userId());
        }
        return new Created(exam, students.size());
    }

    private BankItem bankItem(java.sql.ResultSet r, boolean coding) throws java.sql.SQLException {
        String topic = r.getString(2);
        String label = r.getString(5);
        return new BankItem(r.getObject(1,UUID.class),topic,r.getString(3),r.getString(4),label,r.getBoolean(6),
                coding ? com.prepPilot.core.dto.CodingTags.from(topic,label,r.getString(7)) : List.of());
    }

    private java.time.OffsetDateTime databaseTime(java.time.Instant instant) {
        return instant == null ? null : instant.atOffset(java.time.ZoneOffset.UTC);
    }

    private void validateIds(List<UUID> ids, List<BankItem> bank, String kind) {
        var available = new HashSet<UUID>();
        bank.stream().filter(BankItem::assignable).forEach(item -> available.add(item.id()));
        if (new HashSet<>(ids).size() != ids.size() || !available.containsAll(ids)) {
            throw bad("Invalid or duplicate " + kind + " selection");
        }
    }

    private void assignQuestion(UUID exam, UUID id, int order) {
        jdbc.update("INSERT INTO exam_questions(exam_id,question_id,sort_order) VALUES(?,?,?)", exam, id, order);
    }

    private void assignCoding(UUID exam, UUID id, int marks) {
        jdbc.update("INSERT INTO exam_coding_problems(exam_id,problem_id,max_marks) VALUES(?,?,?)", exam, id, marks);
    }

    private UUID createQuestion(UUID author, Aptitude item) {
        requireTopic(item.topicId(), false);
        if (item.correctText() != null) {
            if (item.correctText().isBlank() || item.correctOption() != null || !item.options().isEmpty()) {
                throw bad("Provide one accepted answer for a fill-in question");
            }
        } else if (item.correctOption() == null || item.options().size() < 2 ||
                item.correctOption() > item.options().size() ||
                item.options().stream().map(String::strip).distinct().count() != item.options().size()) {
            throw bad("Provide distinct answer options and a valid correct option number");
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO questions(id,topic_id,difficulty,statement,explanation,created_by,correct_text,company)
                VALUES(?,?,?,?,?,?,?,?)
                """, id, item.topicId(), item.difficulty().name(), item.statement().strip(), item.explanation(), author,
                item.correctText() == null ? null : item.correctText().strip(), company(item.company()));
        for (int i = 0; i < item.options().size(); i++) {
            jdbc.update("INSERT INTO question_options(question_id,sort_order,body,is_correct) VALUES(?,?,?,?)",
                    id, i + 1, item.options().get(i).strip(), i + 1 == item.correctOption());
        }
        return id;
    }

    private UUID createCoding(UUID author, Coding item) {
        requireTopic(item.topicId(), true);
        if (item.cases().stream().noneMatch(TestCase::hidden) || item.cases().stream().allMatch(TestCase::hidden)) {
            throw bad("A coding problem needs a visible sample and a hidden test");
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO coding_problems(id,topic_id,difficulty,title,statement,constraints_text,created_by,visibility,company)
                VALUES(?,?,?,?,?,?,?,'ASSESSMENT_ONLY',?)
                """, id, item.topicId(), item.difficulty().name(), item.title().strip(),
                item.statement().strip(), item.constraints(), author, company(item.company()));
        int order = 0;
        for (TestCase test : item.cases()) {
            jdbc.update("INSERT INTO test_cases(problem_id,sort_order,input_data,expected_output,is_hidden) VALUES(?,?,?,?,?)",
                    id, ++order, test.input(), test.expectedOutput(), test.hidden());
        }
        return id;
    }

    private String company(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private void requireTopic(UUID id, boolean coding) {
        Boolean exists = jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM topics WHERE id=? AND (category='CODING')=?)",
                Boolean.class, id, coding);
        if (!Boolean.TRUE.equals(exists)) throw bad("Choose a topic for the correct question type");
    }

    private ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }
}

