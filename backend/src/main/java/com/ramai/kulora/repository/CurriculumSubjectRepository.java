package com.ramai.kulora.repository;

import com.ramai.kulora.entity.CurriculumSubject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CurriculumSubjectRepository
        extends JpaRepository<CurriculumSubject, Long> {

    List<CurriculumSubject> findByCurriculumIdOrderByIdAsc(Long curriculumId);

    Optional<CurriculumSubject> findByIdAndCurriculumId(
            Long id, Long curriculumId);

    void deleteByCurriculumId(Long curriculumId);
}