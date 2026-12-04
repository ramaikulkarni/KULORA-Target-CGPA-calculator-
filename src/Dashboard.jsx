
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Target,
  Info,
  CircleHelp,
  Bell,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Sparkles,
  TrendingUp,
  Award,
  Calculator,
  Lightbulb,
  ArrowUpRight,
  Menu,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";

import "./Dashboard.css";
import CurriculumSetup from "./CurriculumSetup";
import PreviousAcademicRecord from "./PreviousAcademicRecord";
import { saveSubjectMarks, getPreviousRecords } from "./curriculumApi";

const emptySubject = () => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  name: "",
  credits: "",
  cca1: "",
  cca2: "",
  midterm: "",
});

const numberOrZero = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};


const getMitWpuGradePoint = (marks, passed) => {
  if (!passed) return 0;
  if (marks >= 90) return 10;
  if (marks >= 80) return 9;
  if (marks >= 70) return 8;
  if (marks >= 60) return 7;
  if (marks >= 50) return 6;
  if (marks >= 45) return 5;
  if (marks >= 40) return 4;
  return 0;
};

const calculateTargetPlan = (
  subjects,
  previousCgpa,
  previousCredits,
  targetCgpa
) => {
  const totalCredits = subjects.reduce(
    (sum, subject) => sum + Number(subject.credits),
    0
  );

  if (totalCredits <= 0) {
    throw new Error("Subject credits must be greater than zero.");
  }

  const requiredSgpa = (
    targetCgpa * (previousCredits + totalCredits) -
    previousCgpa * previousCredits
  ) / totalCredits;

  const optionsBySubject = subjects.map((subject) => {
    const credits = Number(subject.credits);

    if (subject.isPractical) {
      const marks = subject.internal;
      const passed = marks >= 45;

      return [{
        subjectId: String((subject.subjectId ?? subject.id)),
        subjectName: subject.name,
        practical: true,
        marks,
        endTerm: null,
        gradePoint: getMitWpuGradePoint(marks, passed),
        weightedPoints:
          credits * getMitWpuGradePoint(marks, passed),
      }];
    }

    const options = [];

    for (let endTerm = 16; endTerm <= 40; endTerm++) {
      const passed = subject.internal >= 24 && endTerm >= 16;
      const totalMarks = subject.internal + endTerm;
      const gradePoint = getMitWpuGradePoint(totalMarks, passed);

      options.push({
        subjectId: String((subject.subjectId ?? subject.id)),
        subjectName: subject.name,
        practical: false,
        marks: totalMarks,
        endTerm,
        gradePoint,
        weightedPoints: credits * gradePoint,
      });
    }

    return options;
  });

  // Dynamic programming: keep the lowest end-term total for each
  // attainable weighted grade-point score.
  let states = [{
    weightedPoints: 0,
    totalEndTerm: 0,
    choices: [],
  }];

  optionsBySubject.forEach((options) => {
    const next = new Map();

    states.forEach((state) => {
      options.forEach((option) => {
        const weightedPoints =
          state.weightedPoints + option.weightedPoints;

        const totalEndTerm =
          state.totalEndTerm + (option.endTerm ?? 0);

        const key = weightedPoints.toFixed(4);
        const existing = next.get(key);

        if (
          !existing ||
          totalEndTerm < existing.totalEndTerm
        ) {
          next.set(key, {
            weightedPoints,
            totalEndTerm,
            choices: [...state.choices, option],
          });
        }
      });
    });

    states = Array.from(next.values());
  });

  const requiredWeightedPoints = requiredSgpa * totalCredits;

  const feasibleStates = states.filter(
    (state) =>
      state.weightedPoints + 0.000001 >= requiredWeightedPoints
  );

  let selected;

  if (feasibleStates.length > 0) {
    feasibleStates.sort(
      (a, b) =>
        a.totalEndTerm - b.totalEndTerm ||
        b.weightedPoints - a.weightedPoints
    );

    selected = feasibleStates[0];
  } else {
    states.sort(
      (a, b) =>
        b.weightedPoints - a.weightedPoints ||
        a.totalEndTerm - b.totalEndTerm
    );

    selected = states[0];
  }

  const projectedSgpa =
    selected.weightedPoints / totalCredits;

  const projectedCgpa =
    previousCredits + totalCredits > 0
      ? (
          previousCgpa * previousCredits +
          selected.weightedPoints
        ) / (previousCredits + totalCredits)
      : projectedSgpa;

  return {
    achievable: feasibleStates.length > 0,
    requiredSgpa,
    projectedSgpa,
    projectedCgpa,
    totalCredits,
    previousCredits,
    totalEndTerm: selected.totalEndTerm,
    subjectResults: selected.choices,
  };
};
const calculateProvisionalSubjectResults = (
  allSubjects,
  completedSubjects,
  previousCgpa,
  previousCredits,
  targetCgpa
) => {
  const totalCredits = allSubjects.reduce(
    (sum, subject) => sum + Number(subject.credits),
    0
  );

  const requiredWeightedPoints =
    targetCgpa * (previousCredits + totalCredits) -
    previousCgpa * previousCredits;

  return completedSubjects.map((subject) => {
    const credits = Number(subject.credits);
    const subjectId = String(subject.subjectId ?? subject.id);

    if (subject.isPractical) {
      const gradePoint = getMitWpuGradePoint(
        subject.internal,
        subject.internal >= 45
      );

      return {
        subjectId,
        subjectName: subject.name,
        practical: true,
        marks: subject.internal,
        endTerm: null,
        gradePoint,
      };
    }

    if (subject.internal < 24) {
      return {
        subjectId,
        subjectName: subject.name,
        practical: false,
        endTerm: null,
        gradePoint: 0,
        unavailable: true,
        message: "NOT ACHIEVABLE - Internal marks below 24/60",
      };
    }

    const maximumOtherPoints =
      (totalCredits - credits) * 10;

    const requiredGradePoint =
      (requiredWeightedPoints - maximumOtherPoints) / credits;

    if (requiredGradePoint > 10) {
      return {
        subjectId,
        subjectName: subject.name,
        practical: false,
        endTerm: null,
        gradePoint: 0,
        unavailable: true,
        message: "NOT ACHIEVABLE",
      };
    }

    for (let endTerm = 16; endTerm <= 40; endTerm++) {
      const totalMarks = subject.internal + endTerm;
      const gradePoint = getMitWpuGradePoint(
        totalMarks,
        subject.internal >= 24 && endTerm >= 16
      );

      if (gradePoint + 0.000001 >= requiredGradePoint) {
        return {
          subjectId,
          subjectName: subject.name,
          practical: false,
          marks: totalMarks,
          endTerm,
          gradePoint,
          provisional: true,
        };
      }
    }

    return {
      subjectId,
      subjectName: subject.name,
      practical: false,
      endTerm: null,
      gradePoint: 0,
      unavailable: true,
      message: "NOT ACHIEVABLE - Required End-Term marks exceed 40/40",
    };
  });
};
function Dashboard({ loginId, fullName, onLogout }) {
  const storageKey = `kulora-dashboard-${loginId || "guest"}`;

  const [initialData] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);

      if (saved) {
        const data = JSON.parse(saved);

        return {
          targetCgpa: data.targetCgpa ?? "",
          currentCgpa: data.currentCgpa ?? "",
          semester: data.semester ?? "Semester 4",
          subjects:
            Array.isArray(data.subjects) && data.subjects.length
              ? data.subjects
              : [emptySubject()],
        };
      }
    } catch {
      console.error("Could not load saved dashboard data.");
    }

    return {
      targetCgpa: "",
      currentCgpa: "",
      semester: "Semester 4",
      subjects: [emptySubject()],
    };
  });

  const [targetCgpa, setTargetCgpa] = useState(initialData.targetCgpa);
  const [currentCgpa, setCurrentCgpa] = useState(initialData.currentCgpa);
  const [semester, setSemester] = useState(initialData.semester);
const [subjects, setSubjects] = useState(initialData.subjects);
  const [curriculumId, setCurriculumId] = useState(null);
  const [prediction, setPrediction] = useState(null);

  const handleSubjectsLoaded = useCallback((loadedSubjects) => {
    const normalizedSubjects = loadedSubjects.map((subject) => {
      const subjectType =
        String(subject.subjectType || "THEORY").toUpperCase();

      return {
        ...subject,
        subjectType,
        assessmentPattern: subject.assessmentPattern ||
          (subjectType === "PRACTICAL" ? "LCA" : "THEORY"),
        cca1: subject.cca1 ?? "",
        cca2: subject.cca2 ?? "",
        midterm: subject.midterm ?? "",
        lca1: subject.lca1 ?? "",
        lca2: subject.lca2 ?? "",
        lca3: subject.lca3 ?? "",
        endTerm: subject.endTerm ?? "",
      };
    });

    setSubjects(
      normalizedSubjects.length ? normalizedSubjects : [emptySubject()]
    );
  }, []);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newSubject, setNewSubject] = useState(emptySubject());
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      const data = {
        targetCgpa,
        currentCgpa,
        semester,
        subjects,
      };

      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      console.error("Could not save dashboard data.");
    }
  }, [storageKey, targetCgpa, currentCgpa, semester, subjects]);

  const displayName = fullName?.trim() || loginId || "Student";

  const internalTotals = useMemo(() => {
    return subjects.map((subject) => {
      const subjectType = String(
        subject.subjectType || "THEORY"
      ).toUpperCase();

      const pattern = String(
        subject.assessmentPattern || ""
      ).toUpperCase();

      const isPractical =
        subjectType === "PRACTICAL" || pattern === "LCA";

      if (isPractical) {
        const lca1 = numberOrZero(subject.lca1);
        const lca2 = numberOrZero(subject.lca2);
        const lca3 = numberOrZero(subject.lca3);

        return {
          ...subject,
          subjectType: "PRACTICAL",
          isPractical: true,
          internal: lca1 + lca2 + lca3,
          maxMarks: 100,
          valid:
            lca1 >= 0 && lca1 <= 33 &&
            lca2 >= 0 && lca2 <= 33 &&
            lca3 >= 0 && lca3 <= 34,
        };
      }

      const cca1 = numberOrZero(subject.cca1);
      const cca2 = numberOrZero(subject.cca2);
      const midterm = numberOrZero(subject.midterm);

      return {
        ...subject,
        subjectType: "THEORY",
        isPractical: false,
        internal: cca1 + cca2 + midterm,
        maxMarks: 60,
        valid:
          cca1 >= 0 && cca1 <= 15 &&
          cca2 >= 0 && cca2 <= 15 &&
          midterm >= 0 && midterm <= 30,
      };
    });
  }, [subjects]);
  // Automatically calculate provisional and final end-term predictions.
  useEffect(() => {
    let cancelled = false;

    const calculateAutomatically = async () => {
      const target = Number(targetCgpa);
      const currentSemester = Number(String(semester).replace(/\D/g, ""));

      const activeSubjects = internalTotals.filter(
        (subject) => subject.name?.trim()
      );

      const validTarget =
        targetCgpa !== "" &&
        Number.isFinite(target) &&
        target > 0 &&
        target <= 10 &&
        currentSemester >= 1;

      const validSubjectDetails =
        activeSubjects.length > 0 &&
        activeSubjects.every((subject) =>
          subject.name?.trim() &&
          Number.isFinite(Number(subject.credits)) &&
          Number(subject.credits) > 0
        );

      if (!validTarget || !validSubjectDetails) {
        setPrediction(null);
        return;
      }

      const hasAllInternalMarks = (subject) => {
        const marks = subject.isPractical
          ? [subject.lca1, subject.lca2, subject.lca3]
          : [subject.cca1, subject.cca2, subject.midterm];

        return (
          subject.valid &&
          marks.every(
            (mark) => mark !== "" && mark !== null && mark !== undefined
          )
        );
      };

      const completedSubjects = activeSubjects.filter(
        hasAllInternalMarks
      );

      const allSubjectsComplete =
        completedSubjects.length === activeSubjects.length;

      try {
        const academic = await getPreviousRecords(currentSemester);

        if (cancelled) return;

        if (
          currentSemester > 1 &&
          (!academic.allRecordsComplete ||
            academic.previousCgpa === null ||
            academic.previousCgpa === undefined)
        ) {
          setPrediction(null);
          return;
        }

        const previousCredits = Number(
          academic.totalCompletedCredits || 0
        );

        const previousCgpa = previousCredits > 0
          ? Number(academic.previousCgpa)
          : 0;

        if (
          !Number.isFinite(previousCredits) ||
          previousCredits < 0 ||
          !Number.isFinite(previousCgpa) ||
          previousCgpa < 0 ||
          previousCgpa > 10
        ) {
          setPrediction(null);
          return;
        }

        // Show estimates for subjects whose internal marks are complete.
        if (!allSubjectsComplete) {
          const provisionalResults =
            calculateProvisionalSubjectResults(
              activeSubjects,
              completedSubjects,
              previousCgpa,
              previousCredits,
              target
            );

          if (!cancelled) {
            setPrediction(
              provisionalResults.length > 0
                ? {
                    provisional: true,
                    targetCgpa: target,
                    subjectResults: provisionalResults,
                  }
                : null
            );
          }

          return;
        }

        // Calculate the combined final result only after every subject is complete.
        const plan = calculateTargetPlan(
          activeSubjects,
          previousCgpa,
          previousCredits,
          target
        );

        if (!cancelled) {
          setPrediction({
            ...plan,
            targetCgpa: target,
            provisional: false,
          });
        }
      } catch (error) {
        console.error("Automatic end-term calculation failed:", error);
        if (!cancelled) setPrediction(null);
      }
    };

    calculateAutomatically();

    return () => {
      cancelled = true;
    };
  }, [internalTotals, targetCgpa, semester]);
  const progress = useMemo(() => {
    const current = Number(currentCgpa);
    const target = Number(targetCgpa);

    if (
      !currentCgpa ||
      !targetCgpa ||
      !Number.isFinite(current) ||
      !Number.isFinite(target) ||
      target <= 0
    ) {
      return null;
    }

    return Math.min(100, Math.max(0, (current / target) * 100));
  }, [currentCgpa, targetCgpa]);

  const averageInternal = useMemo(() => {
    const namedSubjects = internalTotals.filter(
      (subject) => subject.name.trim()
    );

    if (!namedSubjects.length) return null;

    return (
      namedSubjects.reduce(
        (sum, subject) =>
          sum + (subject.internal / subject.maxMarks) * 100,
        0
      ) / namedSubjects.length
    );
  }, [internalTotals]);
  const updateSubject = (id, field, value) => {
    setSubjects((previous) =>
      previous.map((subject) =>
        subject.id === id
          ? { ...subject, [field]: value }
          : subject
      )
    );
  };

  const addSubject = () => {
    if (!newSubject.name.trim()) {
      setMessage("Please enter a subject name.");
      return;
    }

    if (!newSubject.credits || Number(newSubject.credits) <= 0) {
      setMessage("Please enter valid subject credits.");
      return;
    }

    setSubjects((previous) => [...previous, newSubject]);
    setNewSubject(emptySubject());
    setShowAddForm(false);
    setMessage("Subject added successfully.");
  };

  const deleteSubject = (id) => {
    setSubjects((previous) =>
      previous.length > 1
        ? previous.filter((subject) => subject.id !== id)
        : [emptySubject()]
    );

    if (editingId === id) {
      setEditingId(null);
    }

    setMessage("Subject removed.");
  };

  const handleCalculate = async () => {
    const target = Number(targetCgpa);

    if (
      targetCgpa === "" ||
      !Number.isFinite(target) ||
      target <= 0 ||
      target > 10
    ) {
      setMessage("Enter a target CGPA greater than 0 and up to 10.");
      return;
    }

    const namedSubjects = internalTotals.filter(
      (subject) => subject.name.trim()
    );

    if (namedSubjects.length === 0) {
      setMessage("Add at least one subject before calculating.");
      return;
    }

    if (namedSubjects.length !== internalTotals.length) {
      setMessage("Please complete or remove every empty subject row.");
      return;
    }

    const invalidSubject = namedSubjects.find(
      (subject) =>
        !subject.valid ||
        !(subject.subjectId ?? subject.id) ||
        !Number.isFinite(Number((subject.subjectId ?? subject.id))) ||
        !Number.isFinite(Number(subject.credits)) ||
        Number(subject.credits) <= 0
    );

    if (invalidSubject) {
      setMessage(
        `Check subject name, credits and marks for ${invalidSubject.name}.`
      );
      return;
    }

    const missingMarks = namedSubjects.find((subject) => {
      const fields = subject.isPractical
        ? [subject.lca1, subject.lca2, subject.lca3]
        : [subject.cca1, subject.cca2, subject.midterm];

      return fields.some(
        (value) => value === "" || value === null || value === undefined
      );
    });

    if (missingMarks) {
      setMessage(`Enter all assessment marks for ${missingMarks.name}.`);
      return;
    }

    if (!curriculumId) {
      setMessage("Please confirm your current semester curriculum first.");
      return;
    }

    const currentSemester = Number(
      String(semester).replace(/\D/g, "")
    );

    if (!Number.isFinite(currentSemester) || currentSemester < 1) {
      setMessage("Select a valid current semester.");
      return;
    }

    try {
      setPrediction(null);
      setMessage("Checking previous credits and calculating your target...");

      const academic = await getPreviousRecords(currentSemester);

      if (
        currentSemester > 1 &&
        (!academic.allRecordsComplete ||
          academic.previousCgpa === null ||
          academic.previousCgpa === undefined)
      ) {
        throw new Error(
          "Complete and save SGPA for all previous semesters before calculating your target CGPA."
        );
      }

      const previousCredits = Number(
        academic.totalCompletedCredits || 0
      );

      const previousCgpa =
        previousCredits > 0
          ? Number(academic.previousCgpa)
          : 0;

      if (
        !Number.isFinite(previousCredits) ||
        previousCredits < 0 ||
        !Number.isFinite(previousCgpa) ||
        previousCgpa < 0 ||
        previousCgpa > 10
      ) {
        throw new Error("Previous academic records are invalid.");
      }

      const marksPayload = namedSubjects.map((subject) => {
        if (subject.isPractical) {
          return {
            subjectId: Number((subject.subjectId ?? subject.id)),
            lca1: Number(subject.lca1),
            lca2: Number(subject.lca2),
            lca3: Number(subject.lca3),
          };
        }

        return {
          subjectId: Number((subject.subjectId ?? subject.id)),
          cca1: Number(subject.cca1),
          cca2: Number(subject.cca2),
          midterm: Number(subject.midterm),
          endTerm:
            subject.endTerm === "" ||
            subject.endTerm === null ||
            subject.endTerm === undefined
              ? null
              : Number(subject.endTerm),
        };
      });

      const plan = calculateTargetPlan(
        namedSubjects,
        previousCgpa,
        previousCredits,
        target
      );

      await saveSubjectMarks(curriculumId, marksPayload);

      setPrediction({
        ...plan,
        targetCgpa: target,
      });

      setMessage(
        plan.achievable
          ? "Target CGPA is achievable with the suggested end-term marks."
          : "Target CGPA is not achievable with the current assessment marks."
      );
    } catch (error) {
      console.error("Target CGPA calculation failed:", error);
      setPrediction(null);
      setMessage(
        error.message || "Could not calculate target CGPA."
      );
    }
  };

  const toggleEdit = (id) => {
    if (editingId === id) {
      setEditingId(null);
      setMessage("Subject details saved.");
    } else {
      setEditingId(id);
      setMessage("You can now edit subject name and credits.");
    }
  };

  return (
    <main className="dashboard-page">

      {/* SIDEBAR */}
      <aside
        className={`dashboard-sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <BookOpen size={29} />
            <span className="sidebar-logo-spark">*</span>
          </div>

          <div>
            <h2>KULORA</h2>
            <p>Legacy that shines.</p>
          </div>

          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-quote">
          <span>Dream Big,</span>
          <strong>Score Higher!</strong>
          <div className="quote-underline" />
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <button className="nav-item active">
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </button>

          <button
            className="nav-item"
            onClick={() =>
              document
                .getElementById("target-section")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            <Target size={19} />
            <span>Target CGPA</span>
          </button>

          <button
            className="nav-item"
            onClick={() =>
              setMessage("KULORA helps you plan your semester marks.")
            }
          >
            <Info size={19} />
            <span>About</span>
          </button>

          <button
            className="nav-item"
            onClick={() =>
              setMessage(
                "Enter your marks and credits carefully. Check official university grading rules."
              )
            }
          >
            <CircleHelp size={19} />
            <span>Help</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-university">
            <div className="university-emblem">
              <GraduationCap size={25} />
            </div>

            <div>
              <strong>MIT-WPU</strong>
              <span>Teach You. For Tomorrow.</span>
            </div>
          </div>

          <div className="sidebar-copyright">
            <span>(c) 2026 KULORA | Legacy that shines.</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      {/* MAIN DASHBOARD */}
      <section className="dashboard-main">

        {/* TOPBAR */}
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div className="topbar-university-icon">
              <GraduationCap size={22} />
            </div>

            <strong>MIT-WPU</strong>
            <span className="topbar-divider" />

            <span className="topbar-page-name">
              Target CGPA Predictor
            </span>
          </div>

          <div className="topbar-right">
            <button
              className="notification-button"
              onClick={() => setMessage("You're all caught up!")}
              aria-label="Notifications"
            >
              <Bell size={20} />
              <i />
            </button>

            <div className="topbar-user">
              <div className="user-avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>

              <div className="user-details">
                <strong>{displayName}</strong>
                <span>Student</span>
              </div>

              <button
                className="logout-button"
                onClick={onLogout}
                title="Logout"
                aria-label="Logout"
              >
                <LogOut size={19} />
              </button>
            </div>
          </div>
        </header>

        <div className="dashboard-content">

          {/* WELCOME */}
          <section className="welcome-section">
            <div className="welcome-copy">
              <div className="welcome-eyebrow">
                <Sparkles size={15} />
                YOUR ACADEMIC JOURNEY
              </div>

              <h1>
                Welcome Back,{" "}
                <span>{displayName.split(" ")[0]}!</span>
              </h1>

              <p>
                Plan your end-term marks and reach your target CGPA.
              </p>

              <div className="welcome-mini-line" />
            </div>

            <div className="welcome-art" aria-hidden="true">
              <div className="welcome-orbit orbit-a" />
              <div className="welcome-orbit orbit-b" />
              <div className="welcome-orbit orbit-c" />
              <div className="welcome-art-glow" />

              <div className="welcome-cap">
                <GraduationCap size={94} strokeWidth={1.25} />
              </div>

              <div className="welcome-art-star star-a">*</div>
              <div className="welcome-art-star star-b">*</div>
              <div className="welcome-art-star star-c">*</div>
              <div className="welcome-art-dot dot-a" />
              <div className="welcome-art-dot dot-b" />
            </div>
          </section>

          {/* SUMMARY CARDS */}
          <section className="summary-grid">

            <article className="summary-card">
              <div className="summary-card-top">
                <div className="summary-icon purple-icon">
                  <Award size={22} />
                </div>

                <span className="summary-card-label">
                  CURRENT CGPA
                </span>
              </div>

              <div className="summary-value">
                {currentCgpa
                  ? Number(currentCgpa).toFixed(2)
                  : "-"}
                <small>/ 10</small>
              </div>

              <p>Your previous cumulative score</p>
              <div className="summary-card-glow purple-glow" />
            </article>

            <article className="summary-card">
              <div className="summary-card-top">
                <div className="summary-icon pink-icon">
                  <Target size={22} />
                </div>

                <span className="summary-card-label">
                  TARGET CGPA
                </span>
              </div>

              <div className="summary-value">
                {targetCgpa
                  ? Number(targetCgpa).toFixed(2)
                  : "—"}
                <small>/ 10</small>
              </div>

              <p>Your academic goal</p>
              <div className="summary-card-glow pink-glow" />
            </article>

            <article className="summary-card progress-summary">
              <div className="summary-card-top">
                <div className="summary-icon green-icon">
                  <TrendingUp size={22} />
                </div>

                <span className="summary-card-label">
                  YOUR PROGRESS
                </span>
              </div>

              <div className="progress-summary-body">
                <div
                  className="progress-ring"
                  style={{
                    "--progress": `${progress ?? 0}%`,
                  }}
                >
                  <div className="progress-ring-inner">
                    <strong>
                      {progress === null
                        ? "-"
                        : `${Math.round(progress)}%`}
                    </strong>
                  </div>
                </div>

                <div>
                  <strong className="progress-message">
                    {progress === null
                      ? "Set your goal"
                      : "Keep moving forward!"}
                  </strong>

                  <p>Closer to your goal!</p>
                </div>
              </div>

              <div className="summary-card-glow green-glow" />
            </article>

          </section>

          {/* TARGET CGPA PANEL */}
          <section className="target-panel" id="target-section">
            <div className="target-panel-decoration" />

            <div className="target-panel-content">
              <div className="target-heading">
                <div className="target-heading-icon">
                  <Target size={25} />
                </div>

                <div>
                  <h2>Set Your Target CGPA</h2>
                  <p>
                    Set a goal and plan the marks you need to achieve it.
                  </p>
                </div>
              </div>

              <div className="target-controls">

                <label className="target-field">
                  <span>Current CGPA</span>

                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    placeholder="e.g. 6.81"
                    value={currentCgpa}
                    onChange={(event) =>
                      setCurrentCgpa(event.target.value)
                    }
                  />
                </label>

                <label className="target-field">
                  <span>Target CGPA</span>

                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    placeholder="e.g. 8.00"
                    value={targetCgpa}
                    onChange={(event) =>
                      setTargetCgpa(event.target.value)
                    }
                  />
                </label>

                <label className="target-field semester-field">
                  <span>Current Semester</span>

                  <div className="select-wrap">
                    <select
                      value={semester}
                      onChange={(event) =>
                        setSemester(event.target.value)
                      }
                    >
                      {Array.from({ length: 8 }, (_, index) => (
                        <option key={index + 1}>
                          Semester {index + 1}
                        </option>
                      ))}
                    </select>

                    <ChevronDown size={17} />
                  </div>
                </label>

                <button
                  className="calculate-button"
                  onClick={handleCalculate}
                >
                  <Calculator size={19} />
                  Check Required Marks
                  <ArrowUpRight size={18} />
                </button>

              </div>
            </div>
          </section>

{/* TARGET PREDICTION RESULT */}
          {prediction && (
            <section className="target-result-panel">
              <div className="target-result-heading">
                <div>
                  <span className="target-result-eyebrow">KULORA PREDICTION</span>
                  <h2>Your Target CGPA Result</h2>
                  <p>
                    {prediction.provisional
                      ? "Provisional subject-wise estimates. Final result appears after all subjects are complete."
                      : "Credit-weighted calculation using your previous academic record and current subjects."}
                  </p>
                </div>
                <span className={`target-result-status ${
                  prediction.provisional
                    ? ""
                    : prediction.achievable
                      ? "is-achievable"
                      : "is-not-achievable"
                }`}>
                  {prediction.provisional
                    ? "PROVISIONAL"
                    : prediction.achievable
                      ? "ACHIEVABLE"
                      : "NOT ACHIEVABLE"}
                </span>
              </div>

              {!prediction.provisional && (
                <div className="target-result-metrics">
                  <div>
                    <span>Target CGPA</span>
                    <strong>{prediction.targetCgpa.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>Projected CGPA</span>
                    <strong>{prediction.projectedCgpa.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>Required semester SGPA</span>
                    <strong>{prediction.requiredSgpa.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span>Projected semester SGPA</span>
                    <strong>{prediction.projectedSgpa.toFixed(2)}</strong>
                  </div>
                </div>
              )}

              <h3>Required marks for each subject</h3>
              <div className="target-result-subjects">
                {prediction.subjectResults.map((item) => (
                  <div className="target-result-subject" key={item.subjectId}>
                    <span>{item.subjectName}</span>
                    <strong>
                      {item.unavailable
                        ? item.message
                        : item.practical
                          ? `LCA total: ${item.marks}/100`
                          : `End-Term: ${item.endTerm}/40${item.provisional ? " (Provisional)" : ""}`}
                    </strong>
                    {!item.unavailable && (
                      <small>Grade point: {item.gradePoint.toFixed(0)}</small>
                    )}
                  </div>
                ))}
              </div>

              <p className="target-result-note">
                {prediction.provisional
                  ? "These are provisional estimates. The final combined ACHIEVABLE / NOT ACHIEVABLE result will appear after all subjects have complete marks."
                  : prediction.achievable
                    ? "The suggested marks meet or exceed your target CGPA under the configured grade-point bands."
                    : "The displayed marks give the best projected result found, but it does not reach your target CGPA."}
              </p>
            </section>
          )}

{/* PREVIOUS ACADEMIC RECORD */}
          <PreviousAcademicRecord
            semester={semester}
            onPreviousCgpaChange={setCurrentCgpa}
            onMessage={setMessage}
          />

          {/* CURRICULUM SETUP */}
          <CurriculumSetup
            semester={semester}
            onSubjectsLoaded={handleSubjectsLoaded}
            onMessage={setMessage}
            onCurriculumLoaded={setCurriculumId}
          />

          {/* SUBJECT MARKS */}
          <section className="subjects-section">
            <div className="section-heading-row">
              <div>
                <div className="section-eyebrow">
                  MARKS PLANNER
                </div>

                <h2>Subject-wise Marks</h2>

                <p>
                  Enter your internal marks for each subject.
                </p>
              </div>

              <button
                className="add-subject-button"
                onClick={() => {
                  setShowAddForm((value) => !value);
                  setMessage("");
                }}
              >
                {showAddForm ? (
                  <X size={18} />
                ) : (
                  <Plus size={18} />
                )}

                {showAddForm ? "Cancel" : "Add Subject"}
              </button>
            </div>

            {/* ADD SUBJECT FORM */}
            {showAddForm && (
              <div className="add-subject-panel">
                <div className="add-subject-title">
                  <Plus size={18} />
                  Add a new subject
                </div>

                <div className="add-subject-fields">

                  <label>
                    Subject name

                    <input
                      value={newSubject.name}
                      onChange={(event) =>
                        setNewSubject((old) => ({
                          ...old,
                          name: event.target.value,
                        }))
                      }
                      placeholder="e.g. Machine Learning"
                    />
                  </label>

                  <label>
                    Credits

                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={newSubject.credits}
                      onChange={(event) =>
                        setNewSubject((old) => ({
                          ...old,
                          credits: event.target.value,
                        }))
                      }
                      placeholder="e.g. 4"
                    />
                  </label>

                  <button onClick={addSubject}>
                    <Check size={17} />
                    Add Subject
                  </button>

                </div>
              </div>
            )}

            {/* DESKTOP SUBJECT TABLE */}
            <div className="subject-table-wrap">
              <table className="subject-table">

                <thead>
                  <tr>
                    <th>SUBJECT</th>
                    <th>ASSESSMENT 1</th>
                    <th>ASSESSMENT 2</th>
                    <th>ASSESSMENT 3</th>
                    <th>TOTAL</th>
                    <th>END TERM</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>
                  {internalTotals.map((subject) => (
                    <tr key={subject.id}>

                      <td className="subject-name-cell">
                        <div className="subject-name-content">

                          <span className="subject-symbol">
                            <BookOpen size={20} />
                          </span>

                          <div className="subject-name-fields">

                            <input
                              className="subject-name-input"
                              type="text"
                              value={subject.name}
                              readOnly={editingId !== subject.id}
                              onChange={(event) =>
                                updateSubject(
                                  subject.id,
                                  "name",
                                  event.target.value
                                )
                              }
                              placeholder="Enter subject name"
                            />

                            <input
                              className="subject-credit-input"
                              type="number"
                              min="0.5"
                              step="0.5"
                              placeholder="Credits (e.g. 4)"
                              value={subject.credits}
                              readOnly={editingId !== subject.id}
                              onChange={(event) =>
                                updateSubject(
                                  subject.id,
                                  "credits",
                                  event.target.value
                                )
                              }
                            />

                          </div>
                        </div>
                      </td>

                      {(subject.isPractical
                        ? [
                            ["LCA 1", "lca1", 33],
                            ["LCA 2", "lca2", 33],
                            ["LCA 3", "lca3", 34],
                          ]
                        : [
                            ["CCA 1", "cca1", 15],
                            ["CCA 2", "cca2", 15],
                            ["Midterm", "midterm", 30],
                          ]
                      ).map(([label, field, max]) => (
                        <td key={field}>
                          <label className="marks-field-label">
                            <small>{label} / {max}</small>
                            <input
                              className="marks-input"
                              type="number"
                              min="0"
                              max={max}
                              value={subject[field] ?? ""}
                              onChange={(event) =>
                                updateSubject(
                                  subject.id,
                                  field,
                                  event.target.value
                                )
                              }
                            />
                          </label>
                        </td>
                      ))}
                      <td>
                        <span
                          className={`internal-mark ${
                            subject.valid ? "" : "invalid-mark"
                          }`}
                        >
                          {subject.name.trim() && (!subject.isPractical || [subject.lca1, subject.lca2, subject.lca3].some((mark) => mark !== "" && mark != null)) ? subject.internal : ""}{subject.name.trim() && (!subject.isPractical || [subject.lca1, subject.lca2, subject.lca3].some((mark) => mark !== "" && mark != null)) ? ` / ${subject.maxMarks}` : ""}
                        </span>
                      </td>

                      <td>
                        <span className="endterm-pending">
                          {(() => {
                            const item = prediction?.subjectResults?.find(
                              (result) =>
                                String(result.subjectId) === String((subject.subjectId ?? subject.id))
                            );

                            if (!item) return subject.isPractical ? "Enter LCA marks" : "Enter marks";
                            if (item.unavailable) return "—";
                            if (item.practical) return `LCA: ${item.marks}/100`;
                            return `${item.endTerm}/40`;
                          })()}
                        </span>
                      </td>
                      <td>
                        {(() => {
                          const item = prediction?.subjectResults?.find(
                            (result) =>
                              String(result.subjectId) === String(subject.subjectId ?? subject.id)
                          );

                          if (!subject.name.trim()) {
                            return <span className="status-pill status-empty">Add details</span>;
                          }

                          if (!subject.valid) {
                            return <span className="status-pill status-invalid">Check marks</span>;
                          }

                          if (!item) {
                            return <span className="status-pill status-empty">Enter marks</span>;
                          }

                          if (item.unavailable || (item.practical && item.gradePoint <= 0)) {
                            return <span className="status-pill status-warning">NOT ACHIEVABLE</span>;
                          }

                          return <span className="status-pill status-eligible">ACHIEVABLE</span>;
                        })()}
                      </td>
                      {/* ACTION BUTTONS */}
                      <td>
                        <div className="subject-actions">

                          <button
                            className="edit-subject-button"
                            title={
                              editingId === subject.id
                                ? "Save subject details"
                                : "Edit subject details"
                            }
                            onClick={() => toggleEdit(subject.id)}
                          >
                            {editingId === subject.id ? (
                              <Check size={19} />
                            ) : (
                              <Pencil size={19} />
                            )}
                          </button>

                          <button
                            className="delete-subject-button"
                            title="Remove subject"
                            onClick={() => deleteSubject(subject.id)}
                          >
                            <Trash2 size={19} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>
            </div>

            {/* MOBILE SUBJECT CARDS */}
            <div className="subject-mobile-list">

              {internalTotals.map((subject) => (
                <article
                  className="mobile-subject-card"
                  key={subject.id}
                >

                  <div className="mobile-subject-head">
                    <div>
                      <strong>
                        {subject.name || "New subject"}
                      </strong>

                      <small>
                        {subject.credits || "-"} credits
                      </small>
                    </div>

                    <button
                      onClick={() => deleteSubject(subject.id)}
                      aria-label="Delete subject"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className="mobile-marks-grid">

                    {(subject.isPractical
                      ? [
                          ["LCA 1", "lca1", 33],
                          ["LCA 2", "lca2", 33],
                          ["LCA 3", "lca3", 34],
                        ]
                      : [
                          ["CCA 1", "cca1", 15],
                          ["CCA 2", "cca2", 15],
                          ["Midterm", "midterm", 30],
                        ]
                    ).map(([label, field, max]) => (
                      <label key={field}>
                        <span>{label} / {max}</span>
                        <input
                          type="number"
                          min="0"
                          max={max}
                          value={subject[field] ?? ""}
                          onChange={(event) =>
                            updateSubject(
                              subject.id,
                              field,
                              event.target.value
                            )
                          }
                        />
                      </label>
                    ))}

                  </div>

                  <div className="mobile-subject-total">
                    <span>Internal total</span>
                    <strong>
                      {subject.name.trim() &&
                       (!subject.isPractical ||
                        [subject.lca1, subject.lca2, subject.lca3].some(
                          (mark) => mark !== "" && mark != null
                        ))
                        ? `${subject.internal}/${subject.maxMarks}`
                        : ""}
                    </strong>
                  </div>

                </article>
              ))}

            </div>

            {/* MARKS INFORMATION */}
            <div className="marks-footnote">
              <ShieldCheck size={17} />

              <span>
                Internal = CCA 1 + CCA 2 + Midterm. Minimum internal
                eligibility: 24/60. End-term examination: 40 marks,
                with a minimum passing requirement of 16/40.
              </span>
            </div>

          </section>

          {/* MOTIVATION */}
          <section className="motivation-panel">

            <div className="motivation-icon">
              <Lightbulb size={29} />
            </div>

            <div className="motivation-copy">
              <span>YOUR DAILY MOTIVATION</span>

              <h3>Keep going, you can do it!</h3>

              <p>
                Every mark counts. Stay consistent, plan smart,
                and take one subject at a time.
              </p>

              {averageInternal !== null && (
                <small>
                  Your average internal score so far:{" "}
                  {averageInternal.toFixed(1)}/60
                </small>
              )}
            </div>

            <div className="motivation-chart" aria-hidden="true">

              <div className="chart-bars">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>

              <div className="chart-arrow">
                <TrendingUp size={66} />
              </div>

              <span className="chart-spark">*</span>

            </div>
          </section>

          {/* MESSAGE */}
          {message && (
            <div className="dashboard-message" role="status">
              <Sparkles size={17} />

              <span>{message}</span>

              <button
                onClick={() => setMessage("")}
                aria-label="Dismiss message"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {/* FOOTER */}
          <footer className="dashboard-footer">
            <span>(c) 2026 KULORA | Legacy that shines.</span>

            <span>
              Made for your academic journey{" "}
              <span className="footer-heart">Love</span>
            </span>
          </footer>

        </div>
      </section>
    </main>
  );
}

export default Dashboard;













