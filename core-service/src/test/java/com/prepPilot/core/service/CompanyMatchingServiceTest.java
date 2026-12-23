package com.prepPilot.core.service;

import com.prepPilot.core.dto.ResumeResponse;
import com.prepPilot.core.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CompanyMatchingServiceTest {
    @Test
    void onlyJobRelevantResumeFieldsReachMatching() {
        String text = CompanyMatchingService.resumeText(Map.of(
            "personalDetails",Map.of("email","private@example.com","fullName","Private Name"),
            "skills",List.of("Python","SQL"),
            "projects",List.of(Map.of("description","Built a search engine","link","https://private.invalid"))));
        assertTrue(text.contains("Python"));
        assertTrue(text.contains("Built a search engine"));
        assertFalse(text.contains("private"));
        assertFalse(text.contains("Private Name"));
    }

    @Test
    void missingResumeFailsBeforeReadingCatalogOrCallingMl() {
        var jdbc = mock(JdbcTemplate.class);
        var resumes = mock(ResumeService.class);
        var id = UUID.randomUUID();
        when(resumes.get(id)).thenReturn(ResumeResponse.empty());
        var service = new CompanyMatchingService(jdbc,resumes,"http://localhost:1","test");
        assertThrows(ApiException.class,() -> service.recommend(id));
        verifyNoInteractions(jdbc);
    }

    @Test
    void zeroPerformanceWeightsAreRejected() {
        var service = new CompanyMatchingService(mock(JdbcTemplate.class),mock(ResumeService.class),"http://localhost:1","test");
        var input = new CompanyMatchingService.JobInput("Acme","Developer","Required Python and SQL",0.0,0.0,true);
        assertThrows(ApiException.class,() -> service.save(UUID.randomUUID(),input,true));
    }
}
