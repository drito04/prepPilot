package com.prepPilot.core.repository;

import com.prepPilot.core.model.ExamQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ExamQuestionRepository extends JpaRepository<ExamQuestion, UUID> {
    List<ExamQuestion> findAllByExamIdOrderBySortOrderAsc(UUID examId);

    long countByExamId(UUID examId);
}
