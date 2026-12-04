package com.ramai.kulora.controller;

import com.ramai.kulora.entity.StudentCurriculum;
import com.ramai.kulora.entity.CurriculumSubject;
import com.ramai.kulora.repository.StudentCurriculumRepository;
import com.ramai.kulora.repository.CurriculumSubjectRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/curriculum")
public class CurriculumManagementController {

    private final StudentCurriculumRepository curriculumRepository;
    private final CurriculumSubjectRepository subjectRepository;

    public CurriculumManagementController(
            StudentCurriculumRepository curriculumRepository,
            CurriculumSubjectRepository subjectRepository) {

        this.curriculumRepository = curriculumRepository;
        this.subjectRepository = subjectRepository;
    }

    public static class ConfirmCurriculumRequest {
        public Integer semester;
        public String courseName;
        public String universityName;
        public List<SubjectRequest> subjects;
    }

    public static class SubjectRequest {
        public String subjectCode;
        public String subjectName;
        public Double credits;
        public String subjectType;
        public String assessmentPattern;
    }

    @PostMapping("/confirm")
    @Transactional
    public ResponseEntity<?> confirmCurriculum(
            @RequestBody ConfirmCurriculumRequest request,
            HttpServletRequest httpRequest) {

        HttpSession session = httpRequest.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        Long studentId = (Long) session.getAttribute("studentId");

        if (request == null || request.semester == null
                || request.semester < 1 || request.semester > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please provide a valid semester."));
        }

        if (request.subjects == null || request.subjects.isEmpty()
                || request.subjects.size() > 100) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please provide between 1 and 100 subjects."));
        }

        for (SubjectRequest subject : request.subjects) {

            if (subject == null
                    || subject.subjectName == null
                    || subject.subjectName.isBlank()
                    || subject.subjectName.length() > 200) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Every subject must have a valid name."));
            }

            if (subject.credits == null
                    || subject.credits <= 0
                    || subject.credits > 30) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Each subject must have valid credits greater than 0 and at most 30."));
            }

            String type = subject.subjectType == null
                    ? "THEORY"
                    : subject.subjectType.trim().toUpperCase();

            if (!type.equals("THEORY") && !type.equals("PRACTICAL")) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Subject type must be THEORY or PRACTICAL."));
            }

            if (subject.subjectCode != null && subject.subjectCode.length() > 50) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Subject code is too long."));
            }

            if (subject.assessmentPattern != null
                    && subject.assessmentPattern.length() > 30) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Assessment pattern is too long."));
            }
        }

        Optional<StudentCurriculum> existing =
                curriculumRepository.findByStudentIdAndSemester(
                        studentId, request.semester);

        StudentCurriculum curriculum = existing.orElseGet(StudentCurriculum::new);

        curriculum.setStudentId(studentId);
        curriculum.setSemester(request.semester);
        curriculum.setCourseName(request.courseName);
        curriculum.setUniversityName(request.universityName);
        curriculum.setStatus("CONFIRMED");

        curriculum = curriculumRepository.save(curriculum);

        subjectRepository.deleteByCurriculumId(curriculum.getId());

        List<CurriculumSubject> savedSubjects = new ArrayList<>();

        for (SubjectRequest subjectRequest : request.subjects) {

            CurriculumSubject subject = new CurriculumSubject();

            subject.setCurriculumId(curriculum.getId());
            subject.setSubjectCode(subjectRequest.subjectCode);
            subject.setSubjectName(subjectRequest.subjectName.trim());
            subject.setCredits(subjectRequest.credits);
            subject.setSubjectType(
                    subjectRequest.subjectType == null
                            ? "THEORY"
                            : subjectRequest.subjectType.trim().toUpperCase()
            );
            subject.setAssessmentPattern(subjectRequest.assessmentPattern);

            savedSubjects.add(subjectRepository.save(subject));
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Curriculum confirmed and saved successfully.");
        response.put("curriculumId", curriculum.getId());
        response.put("studentId", studentId);
        response.put("semester", curriculum.getSemester());
        response.put("status", curriculum.getStatus());
        response.put("subjectCount", savedSubjects.size());
        response.put("subjects", savedSubjects);

        return ResponseEntity.ok(response);
    }
}