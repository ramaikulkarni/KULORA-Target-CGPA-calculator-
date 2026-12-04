import { useEffect, useState } from "react";
import {
  uploadCurriculumPdf,
  confirmCurriculum,
  getMyCurriculums,
  getCurriculum,
} from "./curriculumApi";
import {
  Upload,
  FileText,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  LoaderCircle,
  BookOpen,
} from "lucide-react";
import "./CurriculumSetup.css";

const makeSubject = () => ({
  id: `${Date.now()}-${Math.random()}`,
  subjectCode: "",
  subjectName: "",
  credits: "",
  subjectType: "THEORY",
  assessmentPattern: "",
  confidence: "MANUAL",
});

export default function CurriculumSetup({
  semester,
  onSubjectsLoaded,
  onMessage,
  onCurriculumSaved,
  onCurriculumLoaded,
}) {
  const semesterNumber = Number(
    String(semester).replace(/\D/g, "")
  );

  const [file, setFile] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [courseName, setCourseName] = useState("MCA");
  const [universityName, setUniversityName] = useState("MIT-WPU");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedCurriculum, setSavedCurriculum] = useState(false);
  const [error, setError] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [manualSubject, setManualSubject] = useState(makeSubject());

  useEffect(() => {
    let active = true;

    async function loadSavedCurriculum() {
      setSavedCurriculum(false);
      setCandidates([]);
      setSaved(false);
      setError("");

      try {
        const response = await getMyCurriculums();
        const curriculums = response.curriculums || [];

        const matching = curriculums.find(
          (item) => Number(item.semester) === semesterNumber
        );

        if (!matching || !active) return;

        const details = await getCurriculum(matching.id);

        if (!active) return;

        onCurriculumLoaded?.(matching.id);

        const loadedSubjects = (details.subjects || []).map(
          (subject) => ({
            id: `saved-${subject.id}`,
            subjectId: subject.id,
            name: subject.subjectName || "",
            credits: String(subject.credits ?? ""),
            subjectCode: subject.subjectCode || "",
            subjectType: subject.subjectType || "THEORY",
            assessmentPattern: subject.assessmentPattern || "",
            cca1: subject.cca1 ?? "",
            cca2: subject.cca2 ?? "",
            midterm: subject.midterm ?? "",
            endTerm: subject.endTerm ?? "",
            lca1: subject.lca1 ?? "",
            lca2: subject.lca2 ?? "",
            lca3: subject.lca3 ?? "",
          })
        );

        onSubjectsLoaded(loadedSubjects);
        setCourseName(matching.courseName || "MCA");
        setUniversityName(matching.universityName || "MIT-WPU");
        setSavedCurriculum(true);
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    if (semesterNumber >= 1) {
      loadSavedCurriculum();
    }

    return () => {
      active = false;
    };
  }, [semesterNumber, onSubjectsLoaded]);

  const updateCandidate = (id, field, value) => {
    setCandidates((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const handleUpload = async () => {
    if (!file) {
      setError("Please choose your syllabus PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    setSaved(false);

    try {
      const response = await uploadCurriculumPdf(file);

      const extracted = (response.subjects || []).map(
        (subject, index) => ({
          id: `pdf-${Date.now()}-${index}`,
          subjectCode: subject.subjectCode || "",
          subjectName: subject.subjectName || "",
          credits: subject.credits == null
            ? ""
            : String(subject.credits),
          subjectType: subject.subjectType || "THEORY",
          assessmentPattern: subject.assessmentPattern ||
            (subject.subjectType === "PRACTICAL" ? "LCA" : "THEORY"),
          confidence: subject.confidence || "REVIEW",
        })
      );

      setCandidates(extracted);
      setSavedCurriculum(false);

      if (!extracted.length) {
        setError(
          "No subjects were detected. You can add them manually below."
        );
      } else {
        onMessage?.(
          `${extracted.length} possible subjects extracted. Please review them.`
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addManualSubject = () => {
    if (!manualSubject.subjectName.trim()) {
      setError("Enter the subject name.");
      return;
    }

    if (
      !manualSubject.credits ||
      Number(manualSubject.credits) <= 0
    ) {
      setError("Enter valid subject credits.");
      return;
    }

    setCandidates((previous) => [
      ...previous,
      { ...manualSubject, id: `manual-${Date.now()}` },
    ]);

    setManualSubject(makeSubject());
    setShowManual(false);
    setError("");
  };

  const removeCandidate = (id) => {
    setCandidates((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  const handleConfirm = async () => {
    if (!candidates.length) {
      setError("Add at least one subject before confirming.");
      return;
    }

    const invalid = candidates.find(
      (item) =>
        !item.subjectName.trim() ||
        !item.credits ||
        Number(item.credits) <= 0
    );

    if (invalid) {
      setError(
        "Every subject needs a name and valid credits."
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = {
        semester: semesterNumber,
        courseName,
        universityName,
        subjects: candidates.map((item) => ({
          subjectCode: item.subjectCode || "",
          subjectName: item.subjectName.trim(),
          credits: Number(item.credits),
          subjectType: item.subjectType || "THEORY",
          assessmentPattern: item.assessmentPattern || "",
        })),
      };

      await confirmCurriculum(payload);
      await onCurriculumSaved?.();

      const curriculumResponse = await getMyCurriculums();
      const curriculums = curriculumResponse.curriculums || [];

      const matching = curriculums.find(
        (item) => Number(item.semester) === semesterNumber
      );

      if (!matching) {
        throw new Error("Curriculum was saved, but could not be reloaded.");
      }

      const details = await getCurriculum(matching.id);

      onCurriculumLoaded?.(matching.id);

      const dashboardSubjects = (details.subjects || []).map(
        (subject) => ({
          id: `saved-${subject.id}`,
          subjectId: subject.id,
          name: subject.subjectName || "",
          credits: String(subject.credits ?? ""),
          subjectCode: subject.subjectCode || "",
          subjectType: subject.subjectType || "THEORY",
          assessmentPattern: subject.assessmentPattern || "",
          cca1: subject.cca1 ?? "",
          cca2: subject.cca2 ?? "",
          midterm: subject.midterm ?? "",
          endTerm: subject.endTerm ?? "",
          lca1: subject.lca1 ?? "",
          lca2: subject.lca2 ?? "",
          lca3: subject.lca3 ?? "",
        })
      );

      onSubjectsLoaded(dashboardSubjects);setSaved(true);
      setSavedCurriculum(true);
      setCandidates([]);
      setFile(null);
      onMessage?.(
        "Curriculum confirmed and saved successfully."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="curriculum-setup">
      <div className="curriculum-setup-heading">
        <div className="curriculum-heading-icon">
          <BookOpen size={23} />
        </div>
        <div>
          <span>YOUR CURRICULUM</span>
          <h2>Set Up Your Subjects</h2>
          <p>
            Upload your syllabus PDF or enter your subjects manually.
          </p>
        </div>
      </div>

      <div className="curriculum-meta-grid">
        <label>
          Course name
          <input
            value={courseName}
            onChange={(event) => setCourseName(event.target.value)}
            placeholder="e.g. MCA"
          />
        </label>

        <label>
          University
          <input
            value={universityName}
            onChange={(event) => setUniversityName(event.target.value)}
            placeholder="e.g. MIT-WPU"
          />
        </label>

        <div className="curriculum-semester-display">
          <span>Selected semester</span>
          <strong>{semester || "Semester 1"}</strong>
        </div>
      </div>

      {savedCurriculum && (
        <div className="curriculum-saved-note">
          <CheckCircle2 size={17} />
          Your confirmed curriculum for this semester is loaded.
        </div>
      )}

      <div className="curriculum-upload-area">
        <div className="curriculum-upload-icon">
          <FileText size={27} />
        </div>

        <div className="curriculum-upload-copy">
          <strong>Upload syllabus / curriculum PDF</strong>
          <span>PDF only | Maximum file size 10 MB</span>
        </div>

        <input
          id="kulora-curriculum-pdf"
          type="file"
          accept=".pdf,application/pdf"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setError("");
          }}
        />

        <label
          className="curriculum-file-label"
          htmlFor="kulora-curriculum-pdf"
        >
          <Upload size={16} />
          Choose PDF
        </label>

        <button
          className="curriculum-upload-button"
          onClick={handleUpload}
          disabled={loading || !file}
        >
          {loading ? (
            <LoaderCircle className="curriculum-spin" size={17} />
          ) : (
            <Upload size={17} />
          )}
          Extract Subjects
        </button>
      </div>

      {file && (
        <p className="curriculum-selected-file">
          Selected: {file.name}
        </p>
      )}

      <div className="curriculum-manual-row">
        <span>Prefer entering subjects yourself?</span>
        <button
          onClick={() => {
            setShowManual((value) => !value);
            setError("");
          }}
        >
          <Plus size={16} />
          Add Manually
        </button>
      </div>

      {showManual && (
        <div className="curriculum-manual-form">
          <label>
            Subject name
            <input
              value={manualSubject.subjectName}
              onChange={(event) =>
                setManualSubject((old) => ({
                  ...old,
                  subjectName: event.target.value,
                }))
              }
              placeholder="e.g. Machine Learning"
            />
          </label>

          <label>
            Subject code
            <input
              value={manualSubject.subjectCode}
              onChange={(event) =>
                setManualSubject((old) => ({
                  ...old,
                  subjectCode: event.target.value,
                }))
              }
              placeholder="Optional"
            />
          </label>

          <label>
            Credits
            <input
              type="number"
              min="0.5"
              max="30"
              step="0.5"
              value={manualSubject.credits}
              onChange={(event) =>
                setManualSubject((old) => ({
                  ...old,
                  credits: event.target.value,
                }))
              }
              placeholder="e.g. 4"
            />
          </label>

          <label>
            Subject type
            <select
              value={manualSubject.subjectType}
              onChange={(event) =>
                setManualSubject((old) => ({
                  ...old,
                  subjectType: event.target.value,
                }))
              }
            >
              <option value="THEORY">Theory</option>
              <option value="PRACTICAL">Practical / Lab</option>
            </select>
          </label>

          <button onClick={addManualSubject}>
            <Plus size={16} />
            Add to review
          </button>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="curriculum-review">
          <div className="curriculum-review-heading">
            <div>
              <span>REVIEW BEFORE SAVING</span>
              <h3>Review Your Subjects ({candidates.length})</h3>
              <p>
                Check every subject name, code, credit and type.
                Nothing is saved until you confirm.
              </p>
            </div>
          </div>

          <div className="curriculum-review-list">
            {candidates.map((item, index) => (
              <div className="curriculum-review-item" key={item.id}>
                <div className="curriculum-review-number">
                  {index + 1}
                </div>

                <label>
                  Subject name
                  <input
                    value={item.subjectName}
                    onChange={(event) =>
                      updateCandidate(
                        item.id,
                        "subjectName",
                        event.target.value
                      )
                    }
                    placeholder="Subject name"
                  />
                </label>

                <label>
                  Code
                  <input
                    value={item.subjectCode}
                    onChange={(event) =>
                      updateCandidate(
                        item.id,
                        "subjectCode",
                        event.target.value
                      )
                    }
                    placeholder="Optional"
                  />
                </label>

                <label>
                  Credits
                  <input
                    type="number"
                    min="0.5"
                    max="30"
                    step="0.5"
                    value={item.credits}
                    onChange={(event) =>
                      updateCandidate(
                        item.id,
                        "credits",
                        event.target.value
                      )
                    }
                    placeholder="Credits"
                  />
                </label>

                <label>
                  Type
                  <select
                    value={item.subjectType}
                    onChange={(event) =>
                      updateCandidate(
                        item.id,
                        "subjectType",
                        event.target.value
                      )
                    }
                  >
                    <option value="THEORY">Theory</option>
                    <option value="PRACTICAL">Practical</option>
                  </select>
                </label>

                <button
                  className="curriculum-remove-button"
                  onClick={() => removeCandidate(item.id)}
                  title="Remove subject"
                >
                  <Trash2 size={17} />
                </button>

                <small>
                  Extraction: {item.confidence}
                </small>
              </div>
            ))}
          </div>

          <button
            className="curriculum-confirm-button"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle className="curriculum-spin" size={18} />
            ) : (
              <Save size={18} />
            )}
            Confirm and Save Curriculum
          </button>
        </div>
      )}

      {saved && (
        <div className="curriculum-saved-note">
          <CheckCircle2 size={18} />
          Curriculum saved successfully. Your subjects are now in
          the marks planner.
        </div>
      )}

      {error && (
        <div className="curriculum-error" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}

