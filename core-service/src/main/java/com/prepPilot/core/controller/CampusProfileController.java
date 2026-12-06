package com.prepPilot.core.controller;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.security.AuthPrincipal;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CampusProfileController {
    private final JdbcTemplate jdbc;

    public record Profile(UUID id, String name, String department, String rollNumber,
                          BigDecimal cgpa, BigDecimal tenthMarks, BigDecimal twelfthMarks,
                          boolean hasResume, boolean hasPhoto, boolean complete) {}

    private static final String PROFILES = """
            SELECT u.id, u.full_name, p.branch, p.roll_number, p.cgpa, p.tenth_marks, p.twelfth_marks,
                p.resume_pdf IS NOT NULL AS has_resume, p.photo IS NOT NULL AS has_photo,
                c.user_id IS NOT NULL AS complete
            FROM app_users u LEFT JOIN student_profiles p ON p.user_id = u.id
            LEFT JOIN completed_student_profiles c ON c.user_id = u.id
            WHERE u.role = 'STUDENT'
            """;

    @GetMapping("/me/campus-profile")
    @PreAuthorize("hasRole('STUDENT')")
    public Profile own(@AuthenticationPrincipal AuthPrincipal user) {
        return profiles(" AND u.id = ?", user.userId()).getFirst();
    }

    @PutMapping(value = "/me/campus-profile", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public Profile save(@AuthenticationPrincipal AuthPrincipal user,
                        @RequestParam @NotBlank @Size(max=80) String department,
                        @RequestParam @NotBlank @Size(max=64) String rollNumber,
                        @RequestParam @DecimalMin("0") @DecimalMax("10") @Digits(integer=2,fraction=2) BigDecimal cgpa,
                        @RequestParam @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal tenthMarks,
                        @RequestParam @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal twelfthMarks,
                        @RequestParam(required=false) MultipartFile resume,
                        @RequestParam(required=false) MultipartFile photo) throws IOException {
        byte[] pdf = read(resume, 3 * 1024 * 1024);
        byte[] image = read(photo, 1024 * 1024);
        String photoType = image == null ? null : imageType(image);
        if (pdf != null && !prefix(pdf, 0x25, 0x50, 0x44, 0x46, 0x2d)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Upload a PDF resume");
        }
        jdbc.update("""
                INSERT INTO student_profiles
                    (user_id, branch, roll_number, cgpa, tenth_marks, twelfth_marks, resume_pdf, photo, photo_type, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, now())
                ON CONFLICT (user_id) DO UPDATE SET branch=excluded.branch, roll_number=excluded.roll_number,
                    cgpa=excluded.cgpa, tenth_marks=excluded.tenth_marks, twelfth_marks=excluded.twelfth_marks,
                    resume_pdf=coalesce(excluded.resume_pdf, student_profiles.resume_pdf),
                    photo=coalesce(excluded.photo, student_profiles.photo),
                    photo_type=coalesce(excluded.photo_type, student_profiles.photo_type), updated_at=now()
                """, user.userId(), department.strip(), rollNumber.strip(), cgpa, tenthMarks, twelfthMarks,
                pdf, image, photoType);
        return own(user);
    }

    @GetMapping("/staff/students")
    @PreAuthorize("hasAnyRole('ADMIN','INTERVIEWER')")
    public List<Profile> students() {
        return profiles(" AND u.enabled AND c.user_id IS NOT NULL ORDER BY u.full_name, u.id");
    }

    @GetMapping("/me/campus-profile/{file:photo|resume}")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<byte[]> ownFile(@AuthenticationPrincipal AuthPrincipal user, @PathVariable String file) {
        return document(user.userId(), file);
    }

    @GetMapping("/staff/students/{id}/{file:photo|resume}")
    @PreAuthorize("hasAnyRole('ADMIN','INTERVIEWER')")
    public ResponseEntity<byte[]> staffFile(@PathVariable UUID id, @PathVariable String file) {
        return document(id, file);
    }

    private List<Profile> profiles(String suffix, Object... params) {
        return jdbc.query(PROFILES + suffix, (r, i) -> new Profile(r.getObject("id", UUID.class),
                r.getString("full_name"), r.getString("branch"), r.getString("roll_number"),
                r.getBigDecimal("cgpa"), r.getBigDecimal("tenth_marks"), r.getBigDecimal("twelfth_marks"),
                r.getBoolean("has_resume"), r.getBoolean("has_photo"), r.getBoolean("complete")), params);
    }

    private ResponseEntity<byte[]> document(UUID id, String file) {
        boolean photo = file.equals("photo");
        return jdbc.query("""
                SELECT p.photo,p.photo_type,p.resume_pdf FROM student_profiles p
                JOIN app_users u ON u.id=p.user_id WHERE u.id=? AND u.role='STUDENT'
                """, (r, i) -> {
            byte[] bytes = r.getBytes(photo ? "photo" : "resume_pdf");
            if (bytes == null) throw new ApiException(HttpStatus.NOT_FOUND, "File not uploaded");
            var response = ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(photo ? MediaType.parseMediaType(r.getString("photo_type")) : MediaType.APPLICATION_PDF);
            if (!photo) response.header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=resume.pdf");
            return response.body(bytes);
        }, id).stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));
    }

    private static byte[] read(MultipartFile file, int limit) throws IOException {
        if (file == null) return null;
        if (file.isEmpty() || file.getSize() > limit) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "File is empty or exceeds its upload limit");
        }
        return file.getBytes();
    }

    private static String imageType(byte[] bytes) {
        if (prefix(bytes, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
        if (prefix(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg";
        throw new ApiException(HttpStatus.BAD_REQUEST, "Upload a PNG or JPEG photo");
    }

    private static boolean prefix(byte[] bytes, int... magic) {
        if (bytes.length < magic.length) return false;
        for (int i = 0; i < magic.length; i++) if ((bytes[i] & 0xff) != magic[i]) return false;
        return true;
    }
}

