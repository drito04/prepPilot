package com.prepPilot.core.service;

import com.prepPilot.core.exception.ApiException;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.util.*;

@Service
public class CompanyMatchingService {
    private final JdbcTemplate jdbc;
    private final ResumeService resumes;
    private final RestClient client;
    private final String token;

    public CompanyMatchingService(JdbcTemplate jdbc, ResumeService resumes,
            @Value("${app.ml.url:http://localhost:8000}") String url,
            @Value("${app.ml.token:}") String token) {
        this.jdbc = jdbc;
        this.resumes = resumes;
        this.token = token;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(120000);
        client = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }

    public record JobInput(@NotBlank @Size(max=200) String company,
            @NotBlank @Size(max=200) String title, @NotBlank @Size(min=20,max=20000) String description,
            @NotNull @DecimalMin("0") @DecimalMax("1") Double aptitudeWeight,
            @NotNull @DecimalMin("0") @DecimalMax("1") Double codingWeight, boolean active) {}
    public record Job(UUID id, String company, String title, String description,
                      double aptitudeWeight, double codingWeight, boolean active) {}

    public List<Job> jobs(boolean activeOnly) {
        return jdbc.query("SELECT * FROM company_jobs " + (activeOnly ? "WHERE active " : "") + "ORDER BY company,title,id",
            (r,i) -> new Job(r.getObject("id", UUID.class),r.getString("company"),r.getString("title"),
                r.getString("description"),r.getDouble("aptitude_weight"),r.getDouble("coding_weight"),r.getBoolean("active")));
    }

    public Job save(UUID id, JobInput input, boolean create) {
        if (input.aptitudeWeight() + input.codingWeight() <= 0)
            throw new ApiException(HttpStatus.BAD_REQUEST,"At least one performance weight must be positive");
        int count = create ? jdbc.update("INSERT INTO company_jobs VALUES (?,?,?,?,?,?,?)", id,
                input.company().trim(),input.title().trim(),input.description(),input.aptitudeWeight(),input.codingWeight(),input.active())
            : jdbc.update("UPDATE company_jobs SET company=?,title=?,description=?,aptitude_weight=?,coding_weight=?,active=? WHERE id=?",
                input.company().trim(),input.title().trim(),input.description(),input.aptitudeWeight(),input.codingWeight(),input.active(),id);
        if (count == 0) throw new ApiException(HttpStatus.NOT_FOUND,"Job not found");
        return new Job(id,input.company().trim(),input.title().trim(),input.description(),input.aptitudeWeight(),input.codingWeight(),input.active());
    }

    public void delete(UUID id) {
        if (jdbc.update("DELETE FROM company_jobs WHERE id=?",id) == 0)
            throw new ApiException(HttpStatus.NOT_FOUND,"Job not found");
    }

    // Only job-relevant resume fields cross the ML service boundary; contact details are excluded.
    static String resumeText(Map<String,Object> data) {
        var text = new StringBuilder();
        for (String key : List.of("summary","skills","technicalSkills","experience","projects","education",
                "certifications","coursework","achievements","responsibilities")) {
            if (data.containsKey(key)) flatten(data.get(key),text);
        }
        return text.toString().trim();
    }

    private static void flatten(Object value, StringBuilder text) {
        if (value instanceof Map<?,?> map) map.forEach((k,v) -> {
            if (!Set.of("link","credentialUrl","startDate","endDate","grade").contains(k.toString())) flatten(v,text);
        });
        else if (value instanceof Collection<?> items) items.forEach(v -> flatten(v,text));
        else if (value instanceof String s && !s.isBlank()) text.append(s).append('\n');
    }

    public Map<String,Object> recommend(UUID student) {
        var resume = resumes.get(student);
        String text = resumeText(resume.resumeData());
        if (!resume.exists() || text.length() < 20)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Save a resume with skills, projects or experience before matching");
        if (text.length() > 100000)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Shorten your resume to 100000 characters before matching");
        var jobs = jobs(true);
        if (jobs.size() > 5000) throw new ApiException(HttpStatus.CONFLICT,"Deactivate old jobs to keep the active catalog within 5000 roles");
        var performance = performance(student);
        if (jobs.isEmpty()) return Map.of("matches",List.of(),"performance",performance,"resumeVersion",resume.version());
        if (token.isBlank()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Company matching is not configured");
        try {
            @SuppressWarnings("unchecked")
            Map<String,Object> response = client.post().uri("/internal/company-matches")
                .header("X-ML-Token",token).body(Map.of("resumeText",text,"jobs",jobs,"performance",performance))
                .retrieve().body(Map.class);
            if (response == null || !(response.get("matches") instanceof List<?>)) throw new IllegalStateException();
            var result = new HashMap<>(response);
            result.put("performance",performance);
            result.put("resumeVersion",resume.version());
            return result;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Company matching is temporarily unavailable. Please retry shortly.");
        }
    }

    Map<String,Object> performance(UUID student) {
        // Assigned assessments count only after staff release. Practice exams have no manual release.
        return jdbc.queryForObject("""
            WITH evidence AS (
                SELECT a.score, a.integrity_deduction,
                    (SELECT count(*) FROM exam_questions q WHERE q.exam_id=a.exam_id) AS aptitude_max,
                    (SELECT coalesce(sum(p.max_marks),0) FROM exam_coding_problems p WHERE p.exam_id=a.exam_id) AS coding_max,
                    CASE WHEN a.marks_released_at IS NOT NULL THEN
                        (SELECT coalesce(sum(r.marks),0) FROM assessment_coding_reviews r WHERE r.attempt_id=a.id)
                    ELSE (SELECT coalesce(sum(b.awarded_marks),0) FROM coding_attempt_best_marks b WHERE b.attempt_id=a.id) END AS coding
                FROM exam_attempts a JOIN exams e ON e.id=a.exam_id
                WHERE a.student_id=? AND a.status IN ('SUBMITTED','EXPIRED')
                AND (a.marks_released_at IS NOT NULL OR NOT e.assigned_only)
            )
            SELECT avg(CASE WHEN aptitude_max>0 THEN greatest(0,least(100,100.0*(score+integrity_deduction-coding)/aptitude_max)) END),
                   avg(CASE WHEN coding_max>0 THEN greatest(0,least(100,100.0*coding/coding_max)) END),count(*)
            FROM evidence
            """, (r,i) -> {
                var result = new HashMap<String,Object>();
                result.put("aptitude",r.getObject(1));
                result.put("coding",r.getObject(2));
                result.put("assessmentCount",r.getInt(3));
                return result;
            },student);
    }
}
