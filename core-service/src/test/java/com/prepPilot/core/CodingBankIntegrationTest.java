package com.prepPilot.core;

import com.prepPilot.core.model.Role;
import com.prepPilot.core.model.User;
import com.prepPilot.core.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import jakarta.persistence.EntityManager;
import com.prepPilot.core.model.Topic;
import com.prepPilot.core.model.TopicCategory;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CodingBankIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired JwtService tokens;
    @Autowired EntityManager entities;

    private String token(Role role) {
        var user = new User();
        user.setEmail(UUID.randomUUID() + "@test.invalid");
        user.setFullName("Bank test");
        user.setPasswordHash("unused");
        user.setRole(role);
        entities.persist(user);
        return "Bearer " + tokens.generateToken(user);
    }

    @Test
    void authorEditArchiveAndRestoreWithPrivateTests() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String admin = token(Role.ADMIN);
        String student = token(Role.STUDENT);
        String bank = "/api/admin/coding-problems";
        String list = "/api/coding-problems";
        var codingTopic = new Topic();
        codingTopic.setName("Coding bank " + UUID.randomUUID());
        codingTopic.setCategory(TopicCategory.CODING);
        entities.persist(codingTopic);
        UUID topic = codingTopic.getId();
        String form = """
                {"topicId":"%s","title":"Bank integration example","statement":"Echo the input.",
                 "constraints":"","difficulty":"MEDIUM","timeLimitMs":1000,"memoryLimitMb":128,"active":true,
                 "cases":[{"input":"sample","expectedOutput":"sample","hidden":false},
                          {"input":"private-input","expectedOutput":"private-output","hidden":true}]}
                """.formatted(topic);
        var created = mvc.perform(post(bank).header("Authorization", admin).contentType("application/json").content(form))
                .andExpect(status().isCreated()).andReturn();
        UUID id = UUID.fromString(created.getResponse().getContentAsString().replace("\"",""));
        mvc.perform(get(bank + "/" + id).header("Authorization", student)).andExpect(status().isForbidden());
        for (String path : new String[]{list, list + "?topicId=" + topic + "&difficulty=MEDIUM", list + "/" + id}) {
            String json = mvc.perform(get(path).header("Authorization", student)).andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString();
            assertThat(json).contains(id.toString()).doesNotContain("private-input","private-output");
        }
        String archived = form.replace("\"active\":true", "\"active\":false").replace("private-output","changed-output");
        mvc.perform(put(bank + "/" + id).header("Authorization", admin).contentType("application/json").content(archived))
                .andExpect(status().isOk());
        mvc.perform(get(list + "/" + id).header("Authorization", student)).andExpect(status().isNotFound());
        String json = mvc.perform(get(list).header("Authorization", student)).andReturn().getResponse().getContentAsString();
        assertThat(json).doesNotContain(id.toString());
        mvc.perform(get(bank + "/" + id).header("Authorization", admin)).andExpect(jsonPath("$.cases[1].expectedOutput").value("changed-output"));
        mvc.perform(put(bank + "/" + id).header("Authorization", admin).contentType("application/json").content(form))
                .andExpect(status().isOk());
        mvc.perform(get(list + "/" + id).header("Authorization", student))
                .andExpect(status().isOk()).andExpect(jsonPath("$.hiddenTestCaseCount").value(1));
    }
}

