package com.prepPilot.core.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public record ResumeData(
    @Valid @NotNull PersonalDetails personalDetails,

    @Size(max = 2000)
    String summary,

    @Valid @Size(max = 20)
    List<Education> education,

    @Size(max = 100)
    List<@NotBlank @Size(max = 100) String> skills,

    @Valid
    TechnicalSkills technicalSkills,

    @Valid @Size(max = 30)
    List<Experience> experience,

    @Valid @Size(max = 30)
    List<Project> projects,

    @Valid @Size(max = 30)
    List<Certification> certifications,

    @Size(max = 50)
    List<@NotBlank @Size(max = 150) String> coursework,

    @Size(max = 30)
    List<@NotBlank @Size(max = 1000) String> achievements,

    @Valid @Size(max = 20)
    List<Responsibility> responsibilities,

    @Valid @Size(max = 20)
    List<Language> languages
) {

    public record PersonalDetails(
        @NotBlank @Size(max = 150) String fullName,
        @NotBlank @Email @Size(max = 254) String email,
        @Size(max = 30) String phone,
        @Size(max = 200) String location,
        @Size(max = 500) String linkedin,
        @Size(max = 500) String github,
        @Size(max = 500) String portfolio
    ) {}

    public record Education(
        @NotBlank @Size(max = 200) String institution,
        @NotBlank @Size(max = 150) String degree,
        @Size(max = 150) String fieldOfStudy,
        @Size(max = 30) String startDate,
        @Size(max = 30) String endDate,
        @Size(max = 50) String grade
    ) {}

    public record TechnicalSkills(

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            programmingLanguages,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            frameworksAndLibraries,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            databases,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            domainSkills,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            toolsAndPlatforms,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            coreSubjects,

        @Size(max = 50)
        List<@NotBlank @Size(max = 100) String>
            softSkills,

        @Size(max = 100)
        List<@NotBlank @Size(max = 100) String>
            otherSkills

    ) {}

    public record Experience(
        @NotBlank @Size(max = 200) String company,
        @NotBlank @Size(max = 150) String role,
        @Size(max = 100) String employmentType,
        @Size(max = 30) String startDate,
        @Size(max = 30) String endDate,
        @Size(max = 3000) String description
    ) {}

    public record Project(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 500) String technologies,
        @Size(max = 3000) String description,
        @Size(max = 500) String link
    ) {}

    public record Certification(
        @NotBlank @Size(max = 200) String name,
        @Size(max = 200) String issuer,
        @Size(max = 30) String date,
        @Size(max = 500) String credentialUrl
    ) {}

    public record Responsibility(
        @NotBlank @Size(max = 150) String role,
        @Size(max = 200) String organization,
        @Size(max = 30) String startDate,
        @Size(max = 30) String endDate,
        @Size(max = 2000) String description
    ) {}

    public record Language(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 100) String proficiency
    ) {}
}
