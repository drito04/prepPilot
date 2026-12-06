package com.prepPilot.core.service;

import com.prepPilot.core.model.CodingProblem;
import com.prepPilot.core.model.TestCase;
import com.prepPilot.core.repository.CodingProblemRepository;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import static com.prepPilot.core.model.CodeLanguage.*;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CodingPracticeServiceTest {
    @Test
    void visibilityBlocksEveryPracticeEntryBeforeRunningCodeOrWritingSubmissions() {
        var repository = mock(CodingProblemRepository.class);
        var runner = mock(PistonRunner.class);
        var jdbc = mock(JdbcTemplate.class);
        var practice = new CodingPracticeService(repository, runner, jdbc);
        UUID id = UUID.randomUUID();
        var problem = new CodingProblem();
        problem.setVisibility(com.prepPilot.core.model.ProblemVisibility.ASSESSMENT_ONLY);
        when(repository.findWithTestCasesById(id)).thenReturn(Optional.of(problem));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.problem(id));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.grade(id,"print(1)",PYTHON,false));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.submit(UUID.randomUUID(),id,"print(1)",PYTHON));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.history(UUID.randomUUID(),id));
        assertNotNull(practice.assessmentProblem(id));
        verifyNoInteractions(runner,jdbc);
        problem.setVisibility(com.prepPilot.core.model.ProblemVisibility.PRACTICE);
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.problem(id));
        var sampleCase = new TestCase();
        sampleCase.setInputData("1");
        sampleCase.setExpectedOutput("1");
        problem.addTestCase(sampleCase);
        assertNotNull(practice.problem(id));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.assessmentProblem(id));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.gradeAssessment(id,"print(1)",PYTHON,true));
        problem.setVisibility(com.prepPilot.core.model.ProblemVisibility.BOTH);
        assertNotNull(practice.problem(id));
        assertNotNull(practice.assessmentProblem(id));
        problem.setActive(false);
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.problem(id));
        assertThrows(com.prepPilot.core.exception.ApiException.class, () -> practice.assessmentProblem(id));
        verifyNoInteractions(runner,jdbc);
    }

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
        when(runner.run(eq(PYTHON), eq("print(5)"), anyString(), anyInt(), anyInt()))
                .thenReturn(new PistonRunner.Stage(0, null, null, "5 \r\n", "", 12));
        var sample = practice.grade(id, "print(5)", PYTHON, false);
        assertEquals("ACCEPTED", sample.verdict());
        verify(runner, times(1)).run(eq(PYTHON), anyString(), anyString(), anyInt(), anyInt());
        var result = practice.grade(id, "print(5)", PYTHON, true);
        assertEquals("WRONG_ANSWER", result.verdict());
        assertEquals(1, result.testsPassed());
        assertEquals(3, result.testsTotal());
        assertEquals(1, result.samples().size());
    }

    @Test
    void compiledLanguagesReportCompilerFailuresAndTimeouts() {
        var repository = mock(CodingProblemRepository.class);
        var runner = mock(PistonRunner.class);
        var practice = new CodingPracticeService(repository, runner, mock(JdbcTemplate.class));
        UUID id = UUID.randomUUID();
        var problem = new CodingProblem();
        for (boolean hidden : new boolean[]{false, true}) {
            var test = new TestCase();
            test.setInputData("1");
            test.setExpectedOutput("1");
            test.setHidden(hidden);
            problem.addTestCase(test);
        }
        when(repository.findWithTestCasesById(id)).thenReturn(Optional.of(problem));
        when(runner.run(eq(JAVA), anyString(), anyString(), anyInt(), anyInt()))
                .thenReturn(new PistonRunner.Stage(1, "COMPILE_ERROR", null, "", "expected ';'", null));
        var invalid = practice.grade(id, "invalid", JAVA, true);
        assertEquals("COMPILE_ERROR", invalid.verdict());
        assertEquals(2, invalid.testsTotal());
        assertEquals("expected ';'", invalid.compileOutput());
        verify(runner).run(eq(JAVA), anyString(), anyString(), anyInt(), anyInt());

        when(runner.run(eq(CPP), anyString(), anyString(), anyInt(), anyInt()))
                .thenReturn(new PistonRunner.Stage(1, "TO", null, "", "", 2000));
        var timeout = practice.grade(id, "slow program", CPP, false);
        assertEquals("TIME_LIMIT_EXCEEDED", timeout.verdict());
        assertEquals(2000, timeout.runtimeMs());
    }
}
