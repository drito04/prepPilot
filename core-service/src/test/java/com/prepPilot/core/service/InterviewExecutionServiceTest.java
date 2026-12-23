package com.prepPilot.core.service;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodeLanguage;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InterviewExecutionServiceTest {
    @Test void rejectsUnauthorizedExecutionBeforeCallingPiston() {
        var jdbc=mock(JdbcTemplate.class); var runner=mock(PistonRunner.class);
        var id=UUID.randomUUID(); var user=UUID.randomUUID();
        when(jdbc.queryForObject(anyString(),eq(Boolean.class),eq(id),eq(user))).thenReturn(false);
        var service=new InterviewExecutionService(jdbc,runner);
        assertThrows(ApiException.class,()->service.run(id,user,CodeLanguage.PYTHON,"print(1)",""));
        verifyNoInteractions(runner);
    }
    @Test void reusesPistonWithBoundedRuntimeAndReturnsDiagnostics() {
        var jdbc=mock(JdbcTemplate.class); var runner=mock(PistonRunner.class);
        var id=UUID.randomUUID(); var user=UUID.randomUUID();
        when(jdbc.queryForObject(anyString(),eq(Boolean.class),eq(id),eq(user))).thenReturn(true);
        when(runner.run(CodeLanguage.PYTHON,"print(1)","",3000,128))
            .thenReturn(new PistonRunner.Stage(0,null,null,"1\n","",15));
        var result=new InterviewExecutionService(jdbc,runner).run(id,user,CodeLanguage.PYTHON,"print(1)","");
        assertEquals("1\n",result.stdout());assertEquals(15,result.runtimeMs());
    }
}
