package com.ramai.kulora.controller;

import com.ramai.kulora.entity.StudentCurriculum;
import com.ramai.kulora.entity.CurriculumSubject;
import com.ramai.kulora.repository.StudentCurriculumRepository;
import com.ramai.kulora.repository.CurriculumSubjectRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/curriculum")
public class PreviousAcademicRecordController {

    private final StudentCurriculumRepository curriculumRepository;
    private final CurriculumSubjectRepository subjectRepository;

    public PreviousAcademicRecordController(
            StudentCurriculumRepository curriculumRepository,
            CurriculumSubjectRepository subjectRepository) {
        this.curriculumRepository = curriculumRepository;
        this.subjectRepository = subjectRepository;
    }

    public static class SgpaRequest {
        public Double sgpa;
    }

    @PutMapping("/semester/{semester}/sgpa")
    public ResponseEntity<?> saveSemesterSgpa(
            @PathVariable Integer semester,
            @RequestBody SgpaRequest request,
            HttpServletRequest httpRequest) {

        HttpSession session = httpRequest.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        Long studentId = (Long) session.getAttribute("studentId");

        if (semester == null || semester < 1 || semester > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Invalid semester."));
        }

        if (request == null || request.sgpa == null
                || !Double.isFinite(request.sgpa)
                || request.sgpa < 0 || request.sgpa > 10) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "SGPA must be between 0 and 10."));
        }

        Optional<StudentCurriculum> optional =
                curriculumRepository.findByStudentIdAndSemester(
                        studentId, semester);

        if (optional.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of(
                            "message",
                            "Curriculum not found. Please upload or save this semester's curriculum first."
                    ));
        }

        StudentCurriculum curriculum = optional.get();

        if (!"CONFIRMED".equalsIgnoreCase(curriculum.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "message",
                            "Please confirm the semester curriculum before saving SGPA."
                    ));
        }

        curriculum.setSgpa(request.sgpa);
        curriculumRepository.save(curriculum);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Semester SGPA saved successfully.");
        response.put("semester", semester);
        response.put("sgpa", curriculum.getSgpa());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/previous-records")
    public ResponseEntity<?> getPreviousRecords(
            @RequestParam Integer currentSemester,
            HttpServletRequest httpRequest) {

        HttpSession session = httpRequest.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        Long studentId = (Long) session.getAttribute("studentId");

        if (currentSemester == null
                || currentSemester < 1 || currentSemester > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Invalid current semester."));
        }

        List<StudentCurriculum> curriculums =
                curriculumRepository.findByStudentIdOrderBySemesterAsc(studentId);

        List<Map<String, Object>> records = new ArrayList<>();
        List<Integer> missingSemesters = new ArrayList<>();

        double totalCredits = 0.0;
        double weightedPoints = 0.0;
        boolean complete = true;

        for (int semester = 1; semester < currentSemester; semester++) {

            StudentCurriculum curriculum = null;

            for (StudentCurriculum item : curriculums) {
                if (item.getSemester() != null
                        && item.getSemester() == semester) {
                    curriculum = item;
                    break;
                }
            }

            if (curriculum == null
                    || !"CONFIRMED".equalsIgnoreCase(curriculum.getStatus())) {
                missingSemesters.add(semester);
                complete = false;
                continue;
            }

            List<CurriculumSubject> subjects =
                    subjectRepository.findByCurriculumIdOrderByIdAsc(
                            curriculum.getId());

            double semesterCredits = 0.0;

            for (CurriculumSubject subject : subjects) {
                if (subject.getCredits() != null
                        && Double.isFinite(subject.getCredits())
                        && subject.getCredits() > 0) {
                    semesterCredits += subject.getCredits();
                }
            }

            Map<String, Object> record = new LinkedHashMap<>();
            record.put("curriculumId", curriculum.getId());
            record.put("semester", semester);
            record.put("courseName", curriculum.getCourseName());
            record.put("sgpa", curriculum.getSgpa());
            record.put("credits", semesterCredits);
            record.put("subjectCount", subjects.size());

            records.add(record);

            if (curriculum.getSgpa() == null
                    || semesterCredits <= 0) {
                missingSemesters.add(semester);
                complete = false;
            } else {
                totalCredits += semesterCredits;
                weightedPoints += curriculum.getSgpa() * semesterCredits;
            }
        }

        Double previousCgpa = null;

        if (complete && totalCredits > 0) {
            previousCgpa = weightedPoints / totalCredits;
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Previous academic records retrieved successfully.");
        response.put("currentSemester", currentSemester);
        response.put("previousRecords", records);
        response.put("previousCredits", totalCredits);
        response.put("previousCgpa", previousCgpa);
        response.put("complete", complete);
        response.put("missingSemesters", missingSemesters);

        return ResponseEntity.ok(response);
    }
}