package com.prepPilot.core.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "exams")
@Getter @Setter @NoArgsConstructor
public class Exam {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "coding_duration_seconds", nullable = false)
    private int codingDurationSeconds = 1800;

    @Column(nullable = false)
    private boolean published;

    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "assigned_only", nullable = false)
    private boolean assignedOnly;

    @Column(name = "scheduled_at")
    private java.time.Instant scheduledAt;

    @Column(name = "closes_at")
    private java.time.Instant closesAt;
}

