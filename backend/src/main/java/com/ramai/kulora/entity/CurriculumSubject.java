package com.ramai.kulora.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "curriculum_subjects")
public class CurriculumSubject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long curriculumId;

    @Column(length = 50)
    private String subjectCode;

    @Column(nullable = false, length = 200)
    private String subjectName;

    @Column(nullable = false)
    private Double credits;

    @Column(nullable = false, length = 30)
    private String subjectType = "THEORY";

    @Column(length = 30)
    private String assessmentPattern;

    // Theory assessment marks
    private Double cca1;
    private Double cca2;
    private Double midterm;
    private Double endTerm;

    // Practical assessment marks
    private Double lca1;
    private Double lca2;
    private Double lca3;

    public CurriculumSubject() {
    }

    public Long getId() { return id; }

    public Long getCurriculumId() { return curriculumId; }
    public void setCurriculumId(Long curriculumId) { this.curriculumId = curriculumId; }

    public String getSubjectCode() { return subjectCode; }
    public void setSubjectCode(String subjectCode) { this.subjectCode = subjectCode; }

    public String getSubjectName() { return subjectName; }
    public void setSubjectName(String subjectName) { this.subjectName = subjectName; }

    public Double getCredits() { return credits; }
    public void setCredits(Double credits) { this.credits = credits; }

    public String getSubjectType() { return subjectType; }
    public void setSubjectType(String subjectType) { this.subjectType = subjectType; }

    public String getAssessmentPattern() { return assessmentPattern; }
    public void setAssessmentPattern(String assessmentPattern) { this.assessmentPattern = assessmentPattern; }

    public Double getCca1() { return cca1; }
    public void setCca1(Double cca1) { this.cca1 = cca1; }

    public Double getCca2() { return cca2; }
    public void setCca2(Double cca2) { this.cca2 = cca2; }

    public Double getMidterm() { return midterm; }
    public void setMidterm(Double midterm) { this.midterm = midterm; }

    public Double getEndTerm() { return endTerm; }
    public void setEndTerm(Double endTerm) { this.endTerm = endTerm; }

    public Double getLca1() { return lca1; }
    public void setLca1(Double lca1) { this.lca1 = lca1; }

    public Double getLca2() { return lca2; }
    public void setLca2(Double lca2) { this.lca2 = lca2; }

    public Double getLca3() { return lca3; }
    public void setLca3(Double lca3) { this.lca3 = lca3; }
}
