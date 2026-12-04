import { useCallback, useEffect, useState } from "react";
import {
  GraduationCap,
  Save,
  RefreshCw,
  CheckCircle2,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import {
  getPreviousRecords,
  savePreviousSemesterSgpa,
} from "./curriculumApi";

import CurriculumSetup from "./CurriculumSetup";
import "./PreviousAcademicRecord.css";

export default function PreviousAcademicRecord({
  semester,
  onPreviousCgpaChange,
  onMessage,
}) {
  const currentSemester = Number(String(semester).replace(/\D/g, ""));

  const [records, setRecords] = useState([]);
  const [sgpaInputs, setSgpaInputs] = useState({});
  const [loading, setLoading] = useState(false);
  const [savingSemester, setSavingSemester] = useState(null);
  const [error, setError] = useState("");

  const loadRecords = useCallback(async () => {
    if (!Number.isFinite(currentSemester) || currentSemester < 1) {
      setRecords([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await getPreviousRecords(currentSemester);
      const previous = response.previousSemesters || [];

      setRecords(previous);

      setSgpaInputs((old) => {
        const updated = { ...old };

        previous.forEach((record) => {
          if (record.sgpa !== null && record.sgpa !== undefined) {
            updated[record.semester] = String(record.sgpa);
          }
        });

        return updated;
      });

      if (
        response.allRecordsComplete &&
        response.previousCgpa !== null &&
        response.previousCgpa !== undefined
      ) {
        onPreviousCgpaChange?.(
          Number(response.previousCgpa).toFixed(2)
        );
      }
    } catch (err) {
      setError(err.message || "Could not load previous academic records.");
    } finally {
      setLoading(false);
    }
  }, [currentSemester, onPreviousCgpaChange]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleSaveSgpa = async (record) => {
    const value = Number(sgpaInputs[record.semester]);

    if (
      sgpaInputs[record.semester] === "" ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 10
    ) {
      setError(`Enter a valid SGPA between 0 and 10 for Semester ${record.semester}.`);
      return;
    }

    setSavingSemester(record.semester);
    setError("");

    try {
      await savePreviousSemesterSgpa(
        currentSemester,
        record.curriculumId,
        value
      );

      onMessage?.(`Semester ${record.semester} SGPA saved successfully.`);
      await loadRecords();
    } catch (err) {
      setError(err.message || "Could not save SGPA.");
    } finally {
      setSavingSemester(null);
    }
  };

  if (!Number.isFinite(currentSemester) || currentSemester <= 1) {
    return null;
  }

  return (
    <section className="previous-records-section">
      <div className="previous-records-heading">
        <div className="previous-records-icon">
          <GraduationCap size={23} />
        </div>

        <div className="previous-records-title">
          <span>ACADEMIC HISTORY</span>
          <h2>Previous Academic Record</h2>
          <p>
            Add your completed semester curriculum and SGPA.
            KULORA will calculate your credit-weighted CGPA.
          </p>
        </div>

        <button
          type="button"
          className="previous-records-refresh"
          onClick={loadRecords}
          disabled={loading}
          title="Refresh records"
        >
          {loading ? (
            <LoaderCircle className="previous-records-spin" size={17} />
          ) : (
            <RefreshCw size={17} />
          )}
          Refresh
        </button>
      </div>

      {records.length > 0 && (
        <div className="previous-records-summary">
          <div>
            <span>Completed semester credits</span>
            <strong>
              {records
                .filter((record) => record.complete)
                .reduce(
                  (total, record) => total + Number(record.totalCredits || 0),
                  0
                )}
            </strong>
          </div>

          <div>
            <span>Previous CGPA</span>
            <strong>
              {records.every((record) => record.complete)
                ? records.length > 0
                  ? (
                      records.reduce(
                        (total, record) =>
                          total +
                          Number(record.sgpa) * Number(record.totalCredits),
                        0
                      ) /
                      records.reduce(
                        (total, record) =>
                          total + Number(record.totalCredits),
                        0
                      )
                    ).toFixed(2)
                  : "—"
                : "Pending"}
            </strong>
          </div>
        </div>
      )}

      {records.map((record) => (
        <div className="previous-semester-card" key={record.semester}>
          <div className="previous-semester-card-heading">
            <div>
              <span>PREVIOUS SEMESTER</span>
              <h3>Semester {record.semester}</h3>
            </div>

            {record.complete ? (
              <span className="previous-record-status complete">
                <CheckCircle2 size={15} />
                Completed
              </span>
            ) : (
              <span className="previous-record-status pending">
                <AlertCircle size={15} />
                Pending
              </span>
            )}
          </div>

          {!record.hasCurriculum || Number(record.totalCredits) <= 0 ? (
            <div className="previous-curriculum-setup">
              <p>
                {record.hasCurriculum
                  ? "Subject credits are missing. Upload or review this semester's curriculum again."
                  : "No confirmed curriculum found. Upload this semester's syllabus to add subjects and credits."}
              </p>

              <CurriculumSetup
                key={`previous-${record.semester}-${record.curriculumId || "new"}`}
                semester={`Semester ${record.semester}`}
                onSubjectsLoaded={() => {}}
                onMessage={onMessage}
                onCurriculumSaved={loadRecords}
                compact
              />
            </div>
          ) : (
            <div className="previous-semester-details">
              <div className="previous-credit-info">
                <span>Total curriculum credits</span>
                <strong>{record.totalCredits}</strong>
              </div>

              <label className="previous-sgpa-field">
                <span>Semester {record.semester} SGPA</span>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  placeholder="e.g. 7.50"
                  value={sgpaInputs[record.semester] ?? ""}
                  onChange={(event) =>
                    setSgpaInputs((old) => ({
                      ...old,
                      [record.semester]: event.target.value,
                    }))
                  }
                />
              </label>

              <button
                type="button"
                className="previous-sgpa-save"
                onClick={() => handleSaveSgpa(record)}
                disabled={savingSemester === record.semester}
              >
                {savingSemester === record.semester ? (
                  <LoaderCircle className="previous-records-spin" size={17} />
                ) : (
                  <Save size={17} />
                )}
                Save SGPA
              </button>
            </div>
          )}
        </div>
      ))}

      {loading && records.length === 0 && (
        <p className="previous-records-loading">
          <LoaderCircle className="previous-records-spin" size={17} />
          Loading previous semesters...
        </p>
      )}

      {error && (
        <div className="previous-records-error" role="alert">
          {error}
        </div>
      )}

      {records.length > 0 && records.every((record) => record.complete) && (
        <div className="previous-records-success">
          <CheckCircle2 size={18} />
          All previous semester records are complete. Previous CGPA is ready.
        </div>
      )}
    </section>
  );
}