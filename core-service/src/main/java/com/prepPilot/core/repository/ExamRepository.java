package com.prepPilot.core.repository;

import com.prepPilot.core.model.Exam;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamRepository extends JpaRepository<Exam, UUID> {
    List<Exam> findAllByPublishedTrueOrderByTitleAscIdAsc();

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<Exam> findByIdAndPublishedTrue(UUID id);
}
