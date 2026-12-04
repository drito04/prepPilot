package com.prepPilot.core.repository;

import com.prepPilot.core.model.ExamAttempt;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamAttemptRepository extends JpaRepository<ExamAttempt, UUID> {
    List<ExamAttempt> findAllByStudentIdAndExamIdIn(UUID studentId, List<UUID> examIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamAttempt> findByExamIdAndStudentId(UUID examId, UUID studentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ExamAttempt> findByIdAndStudentId(UUID id, UUID studentId);

    @Modifying
    @Query(value = """
            INSERT INTO exam_attempts (exam_id, student_id, started_at, expires_at)
            VALUES (:examId, :studentId, :startedAt, :expiresAt)
            ON CONFLICT (exam_id, student_id) DO NOTHING
            """, nativeQuery = true)
    void insertIfAbsent(@Param("examId") UUID examId,
                        @Param("studentId") UUID studentId,
                        @Param("startedAt") Instant startedAt,
                        @Param("expiresAt") Instant expiresAt);
}
