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

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/curriculum")
public class CurriculumViewController {

    private final StudentCurriculumRepository curriculumRepository;
    private final CurriculumSubjectRepository subjectRepository;

    public CurriculumViewController(
            StudentCurriculumRepository curriculumRepository,
            CurriculumSubjectRepository subjectRepository) {

        this.curriculumRepository = curriculumRepository;
        this.subjectRepository = subjectRepository;
    }

    public static class SgpaRequest {
        public Double sgpa;
    }

    public static class SubjectMarksRequest {
        public List<SubjectMarksItem> subjects;
    }

    public static class SubjectMarksItem {
        public Long subjectId;
        public Double cca1;
        public Double cca2;
        public Double midterm;
        public Double endTerm;
        public Double lca1;
        public Double lca2;
        public Double lca3;
    }

    private boolean validMark(Double mark, double maximum) {
        return mark == null ||
                (Double.isFinite(mark) && mark >= 0 && mark <= maximum);
    }

    private Long getStudentId(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        if (session == null || session.getAttribute("studentId") == null) {
            return null;
        }

        return (Long) session.getAttribute("studentId");
    }

    @GetMapping("/my")
    public ResponseEntity<?> getMyCurriculums(HttpServletRequest request) {

        Long studentId = getStudentId(request);

        if (studentId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        List<StudentCurriculum> curriculums =
                curriculumRepository.findByStudentIdOrderBySemesterAsc(studentId);

        return ResponseEntity.ok(Map.of(
                "message", "Your curriculums retrieved successfully.",
                "curriculums", curriculums
        ));
    }

    @GetMapping("/previous-records/{currentSemester}")
    public ResponseEntity<?> getPreviousRecords(
            @PathVariable Integer currentSemester,
            HttpServletRequest request) {

        Long studentId = getStudentId(request);

        if (studentId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        if (currentSemester == null
                || currentSemester < 1
                || currentSemester > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please provide a valid current semester."));
        }

        List<Map<String, Object>> records = new java.util.ArrayList<>();

        double totalCompletedCredits = 0;
        double weightedSgpaTotal = 0;
        boolean allRecordsComplete = true;

        for (int semester = 1; semester < currentSemester; semester++) {

            Map<String, Object> record = new LinkedHashMap<>();
            record.put("semester", semester);

            Optional<StudentCurriculum> optional =
                    curriculumRepository.findByStudentIdAndSemester(
                            studentId, semester);

            if (optional.isEmpty()
                    || !"CONFIRMED".equalsIgnoreCase(optional.get().getStatus())) {

                record.put("hasCurriculum", false);
                record.put("curriculumId", null);
                record.put("totalCredits", 0);
                record.put("sgpa", null);
                record.put("complete", false);

                allRecordsComplete = false;
                records.add(record);
                continue;
            }

            StudentCurriculum curriculum = optional.get();

            List<CurriculumSubject> subjects =
                    subjectRepository.findByCurriculumIdOrderByIdAsc(
                            curriculum.getId());

            double semesterCredits = subjects.stream()
                    .mapToDouble(subject -> subject.getCredits() == null
                            ? 0 : subject.getCredits())
                    .sum();

            Double sgpa = curriculum.getSgpa();

            boolean complete = semesterCredits > 0
                    && sgpa != null
                    && Double.isFinite(sgpa)
                    && sgpa >= 0
                    && sgpa <= 10;

            record.put("hasCurriculum", true);
            record.put("curriculumId", curriculum.getId());
            record.put("totalCredits", semesterCredits);
            record.put("sgpa", sgpa);
            record.put("complete", complete);

            if (complete) {
                totalCompletedCredits += semesterCredits;
                weightedSgpaTotal += semesterCredits * sgpa;
            } else {
                allRecordsComplete = false;
            }

            records.add(record);
        }

        Double previousCgpa = totalCompletedCredits > 0
                ? weightedSgpaTotal / totalCompletedCredits
                : null;

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Previous academic records retrieved successfully.");
        response.put("currentSemester", currentSemester);
        response.put("previousSemesters", records);
        response.put("totalCompletedCredits", totalCompletedCredits);
        response.put("previousCgpa", allRecordsComplete ? previousCgpa : null);
        response.put("allRecordsComplete", allRecordsComplete);

        return ResponseEntity.ok(response);
    }

    @PutMapping("/previous-records/{currentSemester}/{curriculumId}/sgpa")
    @Transactional
    public ResponseEntity<?> savePreviousSgpa(
            @PathVariable Integer currentSemester,
            @PathVariable Long curriculumId,
            @RequestBody SgpaRequest request,
            HttpServletRequest httpRequest) {

        Long studentId = getStudentId(httpRequest);

        if (studentId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        if (currentSemester == null
                || currentSemester < 1
                || currentSemester > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please provide a valid current semester."));
        }

        if (request == null
                || request.sgpa == null
                || !Double.isFinite(request.sgpa)
                || request.sgpa < 0
                || request.sgpa > 10) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "SGPA must be between 0 and 10."));
        }

        Optional<StudentCurriculum> optional =
                curriculumRepository.findByIdAndStudentId(
                        curriculumId, studentId);

        if (optional.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Curriculum not found."));
        }

        StudentCurriculum curriculum = optional.get();

        if (curriculum.getSemester() >= currentSemester) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Only previous semester SGPA can be saved here."));
        }

        if (!"CONFIRMED".equalsIgnoreCase(curriculum.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please confirm the curriculum first."));
        }

        List<CurriculumSubject> subjects =
                subjectRepository.findByCurriculumIdOrderByIdAsc(
                        curriculum.getId());

        double totalCredits = subjects.stream()
                .mapToDouble(subject -> subject.getCredits() == null
                        ? 0 : subject.getCredits())
                .sum();

        if (totalCredits <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Curriculum credits are missing."));
        }

        curriculum.setSgpa(request.sgpa);
        curriculumRepository.save(curriculum);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Previous semester SGPA saved successfully.");
        response.put("semester", curriculum.getSemester());
        response.put("sgpa", curriculum.getSgpa());
        response.put("totalCredits", totalCredits);

        return ResponseEntity.ok(response);
    }

    @PutMapping("/{curriculumId}/marks")
    @Transactional
    public ResponseEntity<?> saveSubjectMarks(
            @PathVariable Long curriculumId,
            @RequestBody SubjectMarksRequest request,
            HttpServletRequest httpRequest) {

        Long studentId = getStudentId(httpRequest);

        if (studentId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        if (request == null || request.subjects == null
                || request.subjects.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please provide subject marks."));
        }

        Optional<StudentCurriculum> optionalCurriculum =
                curriculumRepository.findByIdAndStudentId(
                        curriculumId, studentId);

        if (optionalCurriculum.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Curriculum not found."));
        }

        StudentCurriculum curriculum = optionalCurriculum.get();

        if (!"CONFIRMED".equalsIgnoreCase(curriculum.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Please confirm the curriculum first."));
        }

        List<CurriculumSubject> savedSubjects =
                subjectRepository.findByCurriculumIdOrderByIdAsc(curriculumId);

        Map<Long, CurriculumSubject> subjectMap = new java.util.HashMap<>();

        for (CurriculumSubject subject : savedSubjects) {
            subjectMap.put(subject.getId(), subject);
        }

        java.util.Set<Long> updatedIds = new java.util.HashSet<>();

        for (SubjectMarksItem item : request.subjects) {

            if (item == null || item.subjectId == null
                    || !updatedIds.add(item.subjectId)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Invalid or duplicate subject ID."));
            }

            CurriculumSubject subject = subjectMap.get(item.subjectId);

            if (subject == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message",
                                "A subject does not belong to this curriculum."));
            }

            boolean practical =
                    "PRACTICAL".equalsIgnoreCase(subject.getSubjectType())
                    || "LCA".equalsIgnoreCase(subject.getAssessmentPattern());

            if (practical) {
                if (!validMark(item.lca1, 33)
                        || !validMark(item.lca2, 33)
                        || !validMark(item.lca3, 34)) {
                    return ResponseEntity.badRequest()
                            .body(Map.of("message",
                                    "Practical marks must be LCA1 /33, LCA2 /33 and LCA3 /34."));
                }

                subject.setLca1(item.lca1);
                subject.setLca2(item.lca2);
                subject.setLca3(item.lca3);

                subject.setCca1(null);
                subject.setCca2(null);
                subject.setMidterm(null);
                subject.setEndTerm(null);

            } else {
                if (!validMark(item.cca1, 15)
                        || !validMark(item.cca2, 15)
                        || !validMark(item.midterm, 30)
                        || !validMark(item.endTerm, 40)) {
                    return ResponseEntity.badRequest()
                            .body(Map.of("message",
                                    "Theory marks must be CCA1 /15, CCA2 /15, Midterm /30 and End-term /40."));
                }

                subject.setCca1(item.cca1);
                subject.setCca2(item.cca2);
                subject.setMidterm(item.midterm);
                subject.setEndTerm(item.endTerm);

                subject.setLca1(null);
                subject.setLca2(null);
                subject.setLca3(null);
            }
        }

        subjectRepository.saveAll(savedSubjects);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Subject marks saved successfully.");
        response.put("curriculumId", curriculumId);
        response.put("subjects", savedSubjects);

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{curriculumId}")
    public ResponseEntity<?> getCurriculum(
            @PathVariable Long curriculumId,
            HttpServletRequest request) {

        Long studentId = getStudentId(request);

        if (studentId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please login first."));
        }

        Optional<StudentCurriculum> optionalCurriculum =
                curriculumRepository.findByIdAndStudentId(
                        curriculumId, studentId);

        if (optionalCurriculum.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Curriculum not found."));
        }

        StudentCurriculum curriculum = optionalCurriculum.get();

        List<CurriculumSubject> subjects =
                subjectRepository.findByCurriculumIdOrderByIdAsc(
                        curriculum.getId());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Curriculum retrieved successfully.");
        response.put("curriculum", curriculum);
        response.put("subjects", subjects);
        response.put("subjectCount", subjects.size());

        return ResponseEntity.ok(response);
    }
}