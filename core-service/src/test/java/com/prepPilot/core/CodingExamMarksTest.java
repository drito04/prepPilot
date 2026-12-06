package com.prepPilot.core;

import com.prepPilot.core.controller.CodingExamController;
import com.prepPilot.core.dto.AptitudeAttemptResponse.Phase;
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
        UUID problem = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO coding_problems(id,topic_id,title,statement,difficulty)
                SELECT ?,id,'Marks fixture','Print 1','EASY'
                FROM topics WHERE name='Arrays' AND category='CODING'
                """, problem);
        jdbc.update("INSERT INTO app_users(id,email,password_hash,full_name,role) VALUES(?,?,?,?,?)",
                userId,userId+"@test.invalid","unused","Exam test","STUDENT");
        jdbc.update("INSERT INTO exams(id,title,duration_seconds,published) VALUES(?,'Mixed exam',600,true)",exam);
        UUID question = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO questions(id,topic_id,statement,difficulty)
                SELECT ?,id,'What is half of 10?','EASY' FROM topics WHERE name='Percentages'
                """, question);
        jdbc.update("""
                INSERT INTO question_options(question_id,sort_order,body,is_correct) VALUES
                (?,1,'5',true),(?,2,'10',false)
                """, question, question);
        jdbc.update("INSERT INTO exam_questions(exam_id,question_id,sort_order) VALUES(?,?,1)", exam, question);
        jdbc.update("INSERT INTO exam_coding_problems VALUES(?,?,12)",exam,problem);
        assertThatThrownBy(() -> aptitude.startOrResume(exam, userId)).isInstanceOf(ApiException.class);
        jdbc.update("""
                INSERT INTO student_profiles(user_id,branch,roll_number,cgpa,tenth_marks,twelfth_marks,resume_pdf,photo)
                VALUES(?,'Computer Science','EXAM-1',8.5,90,92,decode('01','hex'),decode('01','hex'))
                """, userId);
        var started = aptitude.startOrResume(exam,userId);
        assertThat(started.phase()).isEqualTo(Phase.APTITUDE);
        UUID attempt = started.attemptId();
        jdbc.update("""
                INSERT INTO attempt_answers(attempt_id,question_id,selected_option_id)
                SELECT ?,q.id,o.id FROM questions q JOIN question_options o ON o.question_id=q.id
                WHERE q.id=? AND o.is_correct
                """,attempt,question);
        var answer = new CodingExamController.Answer("print(1)", CodeLanguage.PYTHON);
        assertThatThrownBy(() -> exams.submit(user, attempt, problem, answer)).isInstanceOf(ApiException.class);
        assertThat(aptitude.submit(attempt, userId).phase()).isEqualTo(Phase.CODING_READY);
        var coding = aptitude.startCoding(attempt, userId);
        assertThat(coding.phase()).isEqualTo(Phase.CODING);
        assertThat(aptitude.startCoding(attempt, userId).expiresAt()).isEqualTo(coding.expiresAt());
        assertThat(aptitude.submit(attempt, userId).phase()).isEqualTo(Phase.CODING);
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
        var finalized = aptitude.finishCoding(attempt,userId);
        assertThat(finalized.phase()).isEqualTo(Phase.FINISHED);
        assertThat(finalized.score()).isEqualByComparingTo("9");
        assertThat(finalized.maxScore()).isEqualTo(13);
        assertThat(jdbc.queryForObject("SELECT status FROM exam_attempts WHERE id=?", String.class, attempt))
                .isEqualTo("SUBMITTED");
        assertThatThrownBy(() -> exams.submit(user,attempt,problem,answer)).isInstanceOf(ApiException.class);
        verify(judge,times(2)).gradeAssessment(problem,answer.sourceCode(),answer.language(),true);
    }
}

