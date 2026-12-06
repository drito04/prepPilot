package com.prepPilot.core.repository;

import com.prepPilot.core.model.CodingProblem;
import com.prepPilot.core.dto.CodingProblemSummary;
import com.prepPilot.core.model.Difficulty;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.List;
import java.util.UUID;

public interface CodingProblemRepository extends JpaRepository<CodingProblem, UUID> {

    @EntityGraph(attributePaths = "testCases")
    Optional<CodingProblem> findWithTestCasesById(UUID id);

    long countByTopicId(UUID topicId);

    @Query("""
        select new com.prepPilot.core.dto.CodingProblemSummary(p.id, p.title, t.id, t.name, p.difficulty, p.active, p.visibility, p.statement)
        from CodingProblem p, Topic t where p.topicId = t.id
        and (:includeArchived = true or (p.active = true and
            p.visibility <> com.prepPilot.core.model.ProblemVisibility.ASSESSMENT_ONLY))
        and p.topicId = coalesce(:topicId, p.topicId)
        and p.difficulty = coalesce(:difficulty, p.difficulty)
        and exists (select 1 from TestCase test where test.codingProblem = p)
        order by lower(p.title), p.id
        """)
    List<CodingProblemSummary> summaries(boolean includeArchived, UUID topicId, Difficulty difficulty);
}
