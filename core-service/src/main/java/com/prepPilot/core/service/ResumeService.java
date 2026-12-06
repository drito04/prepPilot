package com.prepPilot.core.service;

import com.prepPilot.core.dto.ResumeRequest;
import com.prepPilot.core.dto.ResumeResponse;
import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.Resume;
import com.prepPilot.core.repository.ResumeRepository;
import com.prepPilot.core.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;

import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ResumeService {

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public ResumeResponse get(UUID userId) {
        return resumeRepository.findById(userId)
            .map(ResumeResponse::from)
            .orElseGet(ResumeResponse::empty);
    }

    @Transactional
    public ResumeResponse update(
            UUID userId,
            ResumeRequest request) {

        if (!userRepository.existsById(userId)) {
            throw new ApiException(
                HttpStatus.UNAUTHORIZED,
                "User no longer exists"
            );
        }

        Map<String, Object> resumeData =
            objectMapper.convertValue(
                request.resumeData(),
                new TypeReference<Map<String, Object>>() {}
            );

        Resume resume = resumeRepository.findById(userId)
            .orElseGet(() -> {
                Resume created = new Resume();
                created.setUserId(userId);
                created.setVersion(0);
                return created;
            });

        resume.setResumeData(resumeData);
        resume.setVersion(resume.getVersion() + 1);

        Resume saved = resumeRepository.saveAndFlush(resume);

        return ResumeResponse.from(saved);
    }

    @Transactional
    public void delete(UUID userId) {
        resumeRepository.findById(userId)
            .ifPresent(resumeRepository::delete);
    }
}
