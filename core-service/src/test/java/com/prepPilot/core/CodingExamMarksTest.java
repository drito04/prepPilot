package com.prepPilot.core;

import com.prepPilot.core.controller.CodingExamController;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.model.Role;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CodingPracticeService;
import com.prepPilot.core.service.AptitudeExamService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CodingExamMarksTest {

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    CodingExamController exams;

    @Autowired
    AptitudeExamService aptitude;

    @MockitoBean
    CodingPracticeService judge;

    @Test
    @WithMockUser(roles = "STUDENT")
    void onlyEligibleExamSubmissionsContributeAndBestMarksSurviveRetries() {

        UUID exam = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        UUID problem = UUID.randomUUID();
        UUID topic = UUID.randomUUID();

        UUID aptitudeTopic = UUID.randomUUID();
        UUID question = UUID.randomUUID();
        UUID correctOption = UUID.randomUUID();
        UUID wrongOption = UUID.randomUUID();

        var user = new AuthPrincipal(userId, Role.STUDENT);

        // Create test student
        jdbc.update("""
            INSERT INTO app_users(
                id, email, password_hash, full_name, role
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            userId,
            userId + "@test.invalid",
            "unused",
            "Exam test",
            "STUDENT"
        );

        // Create coding topic
        jdbc.update("""
            INSERT INTO topics(id, name, category)
            VALUES (?, ?, 'CODING')
            """,
            topic,
            "Exam Test Coding Topic " + topic
        );

        // Create coding problem
        jdbc.update("""
            INSERT INTO coding_problems(
                id, topic_id, title, statement,
                constraints_text, difficulty, visibility
            )
            VALUES (?, ?, ?, ?, ?, 'EASY', 'BOTH')
            """,
            problem,
            topic,
            "Exam Test Coding Problem",
            "Print the integer 1.",
            "No input required."
        );

        // Create coding test cases
        jdbc.update("""
            INSERT INTO test_cases(
                problem_id, sort_order, input_data,
                expected_output, is_hidden
            )
            VALUES
                (?, 1, '', '1', false),
                (?, 2, '', '1', true),
                (?, 3, '', '1', true)
            """,
            problem,
            problem,
            problem
        );

        // Create quantitative aptitude topic
        jdbc.update("""
            INSERT INTO topics(id, name, category)
            VALUES (?, ?, 'QUANT')
            """,
            aptitudeTopic,
            "Exam Test Aptitude Topic " + aptitudeTopic
        );

        // Create aptitude question
        jdbc.update("""
            INSERT INTO questions(
                id, topic_id, statement, difficulty,
                explanation, active
            )
            VALUES (?, ?, ?, 'EASY', ?, true)
            """,
            question,
            aptitudeTopic,
            "What is 2 + 2?",
            "Adding 2 and 2 gives 4."
        );

        // Create correct and incorrect options
        jdbc.update("""
            INSERT INTO question_options(
                id, question_id, sort_order, body, is_correct
            )
            VALUES
                (?, ?, 1, '4', true),
                (?, ?, 2, '5', false)
            """,
            correctOption,
            question,
            wrongOption,
            question
        );

        // Create mixed exam
        jdbc.update("""
            INSERT INTO exams(
                id, title, duration_seconds, published
            )
            VALUES (?, 'Mixed exam', 600, true)
            """,
            exam
        );

        // Assign aptitude question
        jdbc.update("""
            INSERT INTO exam_questions(
                exam_id, question_id, sort_order
            )
            VALUES (?, ?, 1)
            """,
            exam,
            question
        );

        // Assign coding problem with 12 marks
        jdbc.update("""
            INSERT INTO exam_coding_problems
            VALUES (?, ?, 12)
            """,
            exam,
            problem
        );

        // Start exam
        var started = aptitude.startOrResume(exam, userId);

        UUID attempt = started.attemptId();

        // Submit correct aptitude answer
        jdbc.update("""
            INSERT INTO attempt_answers(
                attempt_id, question_id, selected_option_id
            )
            VALUES (?, ?, ?)
            """,
            attempt,
            question,
            correctOption
        );

        var answer = new CodingExamController.Answer(
            "print(1)",
            CodeLanguage.PYTHON
        );

        // Mock coding evaluation results
        when(judge.gradeAssessment(
            problem,
            answer.sourceCode(),
            answer.language(),
            true
        )).thenReturn(
            new CodingPracticeService.Result(
                "WRONG_ANSWER", 2, 3, List.of(), 1, null
            ),
            new CodingPracticeService.Result(
                "WRONG_ANSWER", 1, 3, List.of(), 1, null
            )
        );

        // First coding submission earns 8 marks
        assertThat(
            exams.submit(user, attempt, problem, answer)
                .awardedMarks()
        ).isEqualByComparingTo("8");

        // Second coding submission earns 4 marks
        assertThat(
            exams.submit(user, attempt, problem, answer)
                .awardedMarks()
        ).isEqualByComparingTo("4");

        // Practice submission must not affect exam marks
        jdbc.update("""
            INSERT INTO code_submissions(
                user_id, problem_id, language,
                source_code, verdict,
                tests_passed, tests_total
            )
            VALUES (
                ?, ?, 'PYTHON', 'print(1)',
                'ACCEPTED', 3, 3
            )
            """,
            userId,
            problem
        );

        // Best marks must remain 8
        assertThat(
            exams.scores(user, attempt)
                .getFirst()
                .bestMarks()
        ).isEqualByComparingTo("8");

        // Verify exam submission history
        assertThat(
            exams.history(user, attempt, problem)
        ).hasSize(2);

        // Another student must not access this attempt
        assertThatThrownBy(() ->
            exams.submit(
                new AuthPrincipal(
                    UUID.randomUUID(),
                    Role.STUDENT
                ),
                attempt,
                problem,
                answer
            )
        ).isInstanceOf(ApiException.class);

        // Finalize exam
        var finalized = aptitude.submit(attempt, userId);

        // Total: 1 aptitude mark + 8 coding marks
        assertThat(
            finalized.score()
        ).isEqualByComparingTo("9");

        // Maximum: 1 aptitude mark + 12 coding marks
        assertThat(
            finalized.maxScore()
        ).isEqualTo(13);

        // Verify exam status
        assertThat(
            jdbc.queryForObject(
                "SELECT status FROM exam_attempts WHERE id=?",
                String.class,
                attempt
            )
        ).isEqualTo("SUBMITTED");

        // Reject submissions after finalization
        assertThatThrownBy(() ->
            exams.submit(user, attempt, problem, answer)
        ).isInstanceOf(ApiException.class);

        // Verify judge was called exactly twice
        verify(judge, times(2)).gradeAssessment(
            problem,
            answer.sourceCode(),
            answer.language(),
            true
        );
    }
}