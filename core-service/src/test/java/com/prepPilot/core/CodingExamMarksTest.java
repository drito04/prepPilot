package com.prepPilot.core;

import com.prepPilot.core.controller.CodingExamController;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.model.Role;
import com.prepPilot.core.security.AuthPrincipal;
import com.prepPilot.core.service.CodingPracticeService;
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
    @Autowired JdbcTemplate jdbc;
    @Autowired CodingExamController exams;
    @Autowired com.prepPilot.core.service.AptitudeExamService aptitude;
    @MockitoBean CodingPracticeService judge;

    @Test
    @WithMockUser(roles="STUDENT")
    void onlyEligibleExamSubmissionsContributeAndBestMarksSurviveRetries() {
        UUID exam = UUID.randomUUID(), userId = UUID.randomUUID();
        var user = new AuthPrincipal(userId, Role.STUDENT);
        UUID problem = UUID.fromString("65648a47-b246-431e-9235-fddd6946e982");
        jdbc.update("INSERT INTO app_users(id,email,password_hash,full_name,role) VALUES(?,?,?,?,?)",
                userId,userId+"@test.invalid","unused","Exam test","STUDENT");
        jdbc.update("INSERT INTO exams(id,title,duration_seconds,published) VALUES(?,'Mixed exam',600,true)",exam);
        jdbc.update("""
                INSERT INTO exam_questions(exam_id,question_id,sort_order)
                SELECT ?,id,1 FROM questions WHERE source_key='apt_001'
                """,exam);
        jdbc.update("INSERT INTO exam_coding_problems VALUES(?,?,12)",exam,problem);
        var started = aptitude.startOrResume(exam,userId);
        UUID attempt = started.attemptId();
        jdbc.update("""
                INSERT INTO attempt_answers(attempt_id,question_id,selected_option_id)
                SELECT ?,q.id,o.id FROM questions q JOIN question_options o ON o.question_id=q.id
                WHERE q.source_key='apt_001' AND o.is_correct
                """,attempt);
        var answer = new CodingExamController.Answer("print(1)", CodeLanguage.PYTHON);
        when(judge.gradeAssessment(problem,answer.sourceCode(),answer.language(),true)).thenReturn(
                new CodingPracticeService.Result("WRONG_ANSWER",2,3,List.of(),1,null),
                new CodingPracticeService.Result("WRONG_ANSWER",1,3,List.of(),1,null));
        assertThat(exams.submit(user,attempt,problem,answer).awardedMarks()).isEqualByComparingTo("8");
        assertThat(exams.submit(user,attempt,problem,answer).awardedMarks()).isEqualByComparingTo("4");
        jdbc.update("""
                INSERT INTO code_submissions(user_id,problem_id,language,source_code,verdict,tests_passed,tests_total)
                VALUES(?,?,'PYTHON','print(1)','ACCEPTED',3,3)
                """,userId,problem);
        assertThat(exams.scores(user,attempt).getFirst().bestMarks()).isEqualByComparingTo("8");
        assertThat(exams.history(user,attempt,problem)).hasSize(2);
        assertThatThrownBy(() -> exams.submit(new AuthPrincipal(UUID.randomUUID(),Role.STUDENT),attempt,problem,answer))
                .isInstanceOf(ApiException.class);
        var finalized = aptitude.submit(attempt,userId);
        assertThat(finalized.score()).isEqualByComparingTo("9");
        assertThat(finalized.maxScore()).isEqualTo(13);
        assertThat(jdbc.queryForObject("SELECT status FROM exam_attempts WHERE id=?", String.class, attempt))
                .isEqualTo("SUBMITTED");
        assertThatThrownBy(() -> exams.submit(user,attempt,problem,answer)).isInstanceOf(ApiException.class);
        verify(judge,times(2)).gradeAssessment(problem,answer.sourceCode(),answer.language(),true);
    }
}
