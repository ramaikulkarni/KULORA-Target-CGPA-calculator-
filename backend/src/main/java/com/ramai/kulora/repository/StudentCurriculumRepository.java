package com.ramai.kulora.repository;

import com.ramai.kulora.entity.StudentCurriculum;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentCurriculumRepository
        extends JpaRepository<StudentCurriculum, Long> {

    List<StudentCurriculum> findByStudentIdOrderBySemesterAsc(Long studentId);

    Optional<StudentCurriculum> findByIdAndStudentId(
            Long id, Long studentId);

    Optional<StudentCurriculum> findByStudentIdAndSemester(
            Long studentId, Integer semester);
}