package com.prepPilot.core.service;

import com.prepPilot.core.model.CodingProblem;
import com.prepPilot.core.model.TestCase;
import com.prepPilot.core.repository.CodingProblemRepository;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CodingPracticeServiceTest {
    @Test
    void sampleRunSkipsHiddenCasesAndFullEvaluationKeepsTheirOutputPrivate() {
        var repository = mock(CodingProblemRepository.class);
        var runner = mock(PistonRunner.class);
        var practice = new CodingPracticeService(repository, runner, mock(JdbcTemplate.class));
        var problem = new CodingProblem();
        UUID id = UUID.randomUUID();
        for (var input : new String[]{"2 3", "-7 2", "0 0"}) {
            var test = new TestCase();
            test.setInputData(input);
            test.setExpectedOutput(switch (input) {
                case "2 3" -> "5";
                case "-7 2" -> "-5";
                default -> "0";
            });
            test.setHidden(!input.equals("2 3"));
            problem.addTestCase(test);
        }
        when(repository.findWithTestCasesById(id)).thenReturn(Optional.of(problem));
        when(runner.run(eq("print(5)"), anyString(), anyInt(), anyInt()))
                .thenReturn(new PistonRunner.Stage(0, null, null, "5 \r\n"));
        var sample = practice.grade(id, "print(5)", false);
        assertEquals("ACCEPTED", sample.verdict());
        verify(runner, times(1)).run(anyString(), anyString(), anyInt(), anyInt());
        var result = practice.grade(id, "print(5)", true);
        assertEquals("WRONG_ANSWER", result.verdict());
        assertEquals(1, result.testsPassed());
        assertEquals(3, result.testsTotal());
        assertEquals(1, result.samples().size());
    }
}
