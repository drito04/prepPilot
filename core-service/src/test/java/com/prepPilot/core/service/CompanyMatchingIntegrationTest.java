package com.prepPilot.core.service;

import com.prepPilot.core.controller.CompanyMatchingController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CompanyMatchingIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired CompanyMatchingService service;
    @Autowired CompanyMatchingController controller;

    @Test
    @WithMockUser(roles="STUDENT")
    void studentCannotManageCatalog() {
        assertThrows(AccessDeniedException.class, () -> controller.jobs());
        var input = new CompanyMatchingService.JobInput("Acme","Engineer","Required Python and SQL",.5,.5,true);
        assertThrows(AccessDeniedException.class, () -> controller.create(input));
    }

    @Test
    @WithMockUser(roles="ADMIN")
    void catalogCanBeCreatedEditedAndDeactivated() {
        var input = new CompanyMatchingService.JobInput("Acme","Engineer","Required Python and SQL",.2,.8,true);
        var job = controller.create(input);
        assertTrue(service.jobs(true).stream().anyMatch(j -> j.id().equals(job.id())));
        controller.update(job.id(),new CompanyMatchingService.JobInput("Acme","Engineer","Required Python and SQL",.2,.8,false));
        assertFalse(service.jobs(true).stream().anyMatch(j -> j.id().equals(job.id())));
        controller.delete(job.id());
        assertFalse(controller.jobs().stream().anyMatch(j -> j.id().equals(job.id())));
    }

    @Test
    void missingPerformanceIsNullAndUnreleasedAssignedScoresAreExcluded() {
        UUID student=UUID.randomUUID(), exam=UUID.randomUUID(), attempt=UUID.randomUUID();
        jdbc.update("INSERT INTO app_users(id,email,password_hash,full_name,role) VALUES(?,?,?,?,?)",
            student,student+"@test.invalid","unused","Matching test","STUDENT");
        jdbc.update("INSERT INTO exams(id,title,duration_seconds,published,assigned_only) VALUES(?,'Matching test',600,true,true)",exam);
        jdbc.update("INSERT INTO exam_attempts(id,exam_id,student_id,started_at,expires_at,finalized_at,status,score) VALUES(?,?,?,now()-interval '10 minutes',now(),now(),'SUBMITTED',0)",
            attempt,exam,student);
        var hidden = service.performance(student);
        assertEquals(0, hidden.get("assessmentCount"));
        assertNull(hidden.get("aptitude"));
        assertNull(hidden.get("coding"));
        jdbc.update("UPDATE exam_attempts SET marks_released_at=now() WHERE id=?",attempt);
        assertEquals(1, service.performance(student).get("assessmentCount"));
        UUID topic=UUID.randomUUID(), question=UUID.randomUUID(), problem=UUID.randomUUID();
        jdbc.update("INSERT INTO topics(id,name,category) VALUES(?,?,'CODING')",topic,"Matching "+topic);
        jdbc.update("INSERT INTO questions(id,topic_id,statement,difficulty) VALUES(?,?,'Fixture question','EASY')",question,topic);
        jdbc.update("INSERT INTO coding_problems(id,topic_id,title,statement,difficulty) VALUES(?,?,'Fixture problem','Fixture','EASY')",problem,topic);
        jdbc.update("INSERT INTO exam_questions(exam_id,question_id,sort_order) VALUES(?,?,1)",exam,question);
        jdbc.update("INSERT INTO exam_coding_problems(exam_id,problem_id,max_marks) VALUES(?,?,20)",exam,problem);
        jdbc.update("INSERT INTO assessment_coding_reviews(attempt_id,problem_id,marks) VALUES(?,?,10)",attempt,problem);
        jdbc.update("UPDATE exam_attempts SET score=11 WHERE id=?",attempt);
        var measured = service.performance(student);
        assertEquals(100.0,((Number) measured.get("aptitude")).doubleValue());
        assertEquals(50.0,((Number) measured.get("coding")).doubleValue());
    }
}
