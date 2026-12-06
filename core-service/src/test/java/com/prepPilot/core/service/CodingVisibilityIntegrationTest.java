package com.prepPilot.core.service;

import com.prepPilot.core.model.*;
import com.prepPilot.core.security.JwtService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CodingVisibilityIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired EntityManager entities;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService tokens;
    @MockitoBean PistonRunner runner;

    private User user(Role role) {
        var u = new User();
        u.setEmail(UUID.randomUUID() + "@test.invalid");
        u.setFullName("Visibility test");
        u.setPasswordHash("unused");
        u.setRole(role);
        entities.persist(u);
        return u;
    }

    @Test
    void reservedQuestionRequiresOwnedOpenAllocatedAttemptAndCannotBeUsedForPractice() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        var owner = user(Role.STUDENT);
        String student = "Bearer " + tokens.generateToken(owner);
        String other = "Bearer " + tokens.generateToken(user(Role.STUDENT));
        String admin = "Bearer " + tokens.generateToken(user(Role.ADMIN));
        var topic = new Topic();
        topic.setName("Visibility " + UUID.randomUUID());
        topic.setCategory(TopicCategory.CODING);
        entities.persist(topic);
        entities.flush();
        String bank = "/api/admin/coding-problems";
        String form = """
                {"topicId":"%s","title":"Reserved echo","statement":"Echo input","difficulty":"EASY",
                 "timeLimitMs":1000,"memoryLimitMb":128,"active":true,"visibility":"ASSESSMENT_ONLY",
                 "cases":[{"input":"sample","expectedOutput":"sample","hidden":false},
                          {"input":"secret-input","expectedOutput":"secret-output","hidden":true}]}
                """.formatted(topic.getId());
        String id = mvc.perform(post(bank).header("Authorization",admin).contentType("application/json").content(form))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString().replace("\"", "");
        mvc.perform(get(bank + "/" + id).header("Authorization",admin))
                .andExpect(jsonPath("$.visibility").value("ASSESSMENT_ONLY"));
        // Old clients that omit visibility must not accidentally expose a reserved problem.
        mvc.perform(put(bank + "/" + id).header("Authorization",admin).contentType("application/json")
                .content(form.replace(",\"visibility\":\"ASSESSMENT_ONLY\"", ""))).andExpect(status().isOk());
        mvc.perform(get(bank + "/" + id).header("Authorization",admin))
                .andExpect(jsonPath("$.visibility").value("ASSESSMENT_ONLY"));
        String list = mvc.perform(get("/api/coding-problems").param("topicId", topic.getId().toString())
                .param("difficulty", "EASY").header("Authorization",student))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(list).doesNotContain(id);
        mvc.perform(get("/api/coding-problems/" + id).header("Authorization",student)).andExpect(status().isNotFound());
        mvc.perform(get("/api/submissions").param("problemId",id).header("Authorization",student)).andExpect(status().isNotFound());
        String answer = "{\"problemId\":\"" + id + "\",\"sourceCode\":\"print(input())\",\"language\":\"PYTHON\"}";
        for (String action : new String[]{"run", "submit"}) {
            mvc.perform(post("/api/coding/" + action).header("Authorization",student)
                    .contentType("application/json").content(answer)).andExpect(status().isNotFound());
        }
        verifyNoInteractions(runner);

        UUID exam = UUID.randomUUID(), attempt = UUID.randomUUID();
        jdbc.update("INSERT INTO exams(id,title,duration_seconds,published) VALUES(?,'Visibility exam',600,true)",exam);
        mvc.perform(put("/api/admin/exams/" + exam + "/coding-problems/" + id).header("Authorization",admin)
                .contentType("application/json").content("{\"maxMarks\":12}")).andExpect(status().isOk());
        jdbc.update("""
                INSERT INTO exam_attempts(id,exam_id,student_id,started_at,expires_at)
                VALUES(?,?,?,now(),now()+interval '10 minutes')
                """,attempt,exam,owner.getId());
        String route = "/api/attempts/" + attempt + "/coding/" + id;
        mvc.perform(get(route).header("Authorization",student)).andExpect(status().isConflict());
        jdbc.update("""
                UPDATE exam_attempts SET aptitude_finished_at=now(),coding_expires_at=now()+interval '10 minutes'
                WHERE id=?
                """, attempt);
        String detail = mvc.perform(get(route).header("Authorization",student)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(detail).contains("sample").doesNotContain("secret-input", "secret-output");
        mvc.perform(get(route).header("Authorization",other)).andExpect(status().isConflict());
        mvc.perform(get("/api/attempts/" + attempt + "/coding/" + UUID.randomUUID()).header("Authorization",student))
                .andExpect(status().isConflict());
        for (String action : new String[]{"run", "submit"}) {
            mvc.perform(post(route + "/" + action).header("Authorization",other)
                    .contentType("application/json").content(answer)).andExpect(status().is4xxClientError());
        }
        verifyNoInteractions(runner);
        when(runner.run(any(),anyString(),anyString(),anyInt(),anyInt()))
                .thenReturn(new PistonRunner.Stage(0,null,null,"sample","",1));
        mvc.perform(post(route + "/run").header("Authorization",student).contentType("application/json").content(answer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.testsTotal").value(1));
        mvc.perform(post(route + "/submit").header("Authorization",student).contentType("application/json").content(answer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.testsTotal").value(2))
                .andExpect(jsonPath("$.awardedMarks").value(6));
        clearInvocations(runner);
        jdbc.update("""
                UPDATE exam_attempts SET aptitude_finished_at=now()-interval '2 seconds',
                    coding_expires_at=now()-interval '1 second' WHERE id=?
                """,attempt);
        mvc.perform(get(route).header("Authorization",student)).andExpect(status().isConflict());
        for (String action : new String[]{"run", "submit"}) {
            mvc.perform(post(route + "/" + action).header("Authorization",student)
                    .contentType("application/json").content(answer)).andExpect(status().isConflict());
        }
        verifyNoInteractions(runner);

        mvc.perform(put(bank + "/" + id).header("Authorization",admin).contentType("application/json")
                .content(form.replace("ASSESSMENT_ONLY","PRACTICE"))).andExpect(status().isOk());
        mvc.perform(get("/api/coding-problems/" + id).header("Authorization",student)).andExpect(status().isOk());
        UUID nextExam = UUID.randomUUID();
        jdbc.update("INSERT INTO exams(id,title,duration_seconds) VALUES(?,'Next exam',600)",nextExam);
        mvc.perform(put("/api/admin/exams/" + nextExam + "/coding-problems/" + id).header("Authorization",admin)
                .contentType("application/json").content("{\"maxMarks\":12}")).andExpect(status().isNotFound());
    }
}

