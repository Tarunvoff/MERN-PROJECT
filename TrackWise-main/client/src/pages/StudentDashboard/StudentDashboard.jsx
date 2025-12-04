import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  GraduationCap,
  ClipboardList,
  CheckCircle2,
  Clock,
  RefreshCcw,
  CalendarRange,
  MapPin,
  UserCircle,
  Sparkles,
  Target,
  Brain,
} from "lucide-react";
import StudentAITutor from "../../components/StudentAITutor/StudentAITutor";
import StudentDashboardAssignments from "../../components/StudentDashboardAssignments/StudentDashboardAssignments";
import ProgramChat from "../../components/ProgramChat/ProgramChat";
import "./studentdashboard.css";
import {
  getStudentAssignments,
  getStudentProfile,
  getStudentPrograms,
  enrollInProgram,
} from "../../services/StudentOperations";
import {
  setStudentLoading,
  setStudentPrograms,
  setStudentProfile,
  setStudentAssignments,
} from "../../redux/actions/studentActions";
import { setAuthState } from "../../redux/actions/authActions";
import { showToast } from "../../hooks/useToast";

const formatDate = (value) => {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "--";
  }
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const formatDateRange = (start, end) => {
  const startLabel = formatDate(start);
  const endLabel = formatDate(end);

  if (start && end && startLabel !== "--" && endLabel !== "--") {
    return `${startLabel} – ${endLabel}`;
  }

  if (startLabel !== "--") {
    return startLabel;
  }

  if (endLabel !== "--") {
    return endLabel;
  }

  return "Schedule TBA";
};

const normaliseStatus = (status) =>
  typeof status === "string" && status.trim().length
    ? status.trim().toLowerCase().replace(/\s+/g, "-")
    : "scheduled";

const normaliseId = (value) =>
  value === undefined || value === null ? "" : value.toString();

const getProgramKey = (program) => {
  if (!program) return "";
  if (typeof program === "string" || typeof program === "number") {
    return normaliseId(program);
  }

  return normaliseId(
    program.id ??
      program._id ??
      program.programId ??
      program.programID ??
      (program.program ? program.program.id ?? program.program._id : undefined)
  );
};

const HERO_HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Adaptive AI Tutor",
    description: "Personalised guidance that remembers your progress and study goals.",
  },
  {
    icon: Target,
    title: "Focused Assignments",
    description: "Stay on track with curated tasks designed by your instructors and AI.",
  },
  {
    icon: Brain,
    title: "Program Mastery",
    description: "Join cohorts, collaborate with trainers, and accelerate your career path.",
  },
];

const DASHBOARD_TABS = [
  { key: "assignments", label: "Assignments" },
  { key: "programs", label: "Programs" },
  { key: "chat", label: "Program Chat" },
  { key: "tutor", label: "AI Tutor" },
];

export default function StudentDashboard() {
  const dispatch = useDispatch();
  const token = typeof window !== "undefined" ? localStorage.getItem("Token") : null;
  const { profile, assignments, loading, programs } = useSelector((state) => state.student);

  const [enrollingId, setEnrollingId] = useState(null);
  const [enrollSuccess, setEnrollSuccess] = useState(null);
  const [activeTab, setActiveTab] = useState(DASHBOARD_TABS[0].key);
  const [programError, setProgramError] = useState(null);

  const pendingAssignments = useMemo(
    () => (Array.isArray(assignments) ? assignments : []),
    [assignments]
  );

  const availablePrograms = useMemo(
    () => (Array.isArray(programs) ? programs.filter((program) => !program.isEnrolled) : []),
    [programs]
  );

  const enrolledProgramsFromList = useMemo(
    () => (Array.isArray(programs) ? programs.filter((program) => program.isEnrolled) : []),
    [programs]
  );

  const enrolledPrograms = useMemo(() => {
    if (enrolledProgramsFromList.length) {
      return enrolledProgramsFromList;
    }
    if (Array.isArray(profile?.enrolledPrograms)) {
      return profile.enrolledPrograms;
    }
    return [];
  }, [enrolledProgramsFromList, profile]);

  const displayName = profile?.name || "Learner";
  const studentId = profile?.studentId ?? profile?.numericId ?? "--";
  const completedTasks = profile?.progress?.completedTasks ?? 0;
  const pendingTasks = profile?.progress?.pendingTasks ?? pendingAssignments.length;
  const totalTasks = completedTasks + pendingTasks;
  const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const averageScore = profile?.progress?.averageScore;
  const enrolledCount = enrolledPrograms.length;
  const totalProgramsCount =
    (Array.isArray(programs) ? programs.length : enrolledPrograms.length) || 0;

  const nextProgram = useMemo(() => {
    const pool = [...enrolledPrograms, ...availablePrograms];
    const withDates = pool
      .map((program) => {
        if (!program?.startDate) return null;
        const date = new Date(program.startDate);
        if (Number.isNaN(date.getTime())) return null;
        return { program, date };
      })
      .filter(Boolean)
      .sort((a, b) => a.date - b.date);

    if (withDates.length > 0) {
      return withDates[0].program;
    }

    return pool.length > 0 ? pool[0] : null;
  }, [availablePrograms, enrolledPrograms]);

  const loadStudentData = useCallback(async () => {
    if (!token) return;
    try {
      setProgramError(null);
      dispatch(setStudentLoading(true));
      await Promise.all([
        getStudentProfile(token, dispatch),
        getStudentAssignments(token, dispatch),
        getStudentPrograms(token, dispatch).catch((error) => {
          setProgramError(
            error?.message || error?.response?.data?.message || "Unable to load programs"
          );
          return [];
        }),
      ]);
    } catch (error) {
      const message =
        error?.message || error?.response?.data?.message || "Unable to sync student data";
      console.error("Student dashboard sync error:", error);
      showToast(message, "error");
    } finally {
      dispatch(setStudentLoading(false));
    }
  }, [dispatch, token]);

  useEffect(() => {
    if (!token) return;
    loadStudentData();
  }, [token, loadStudentData]);

  useEffect(() => {
    if (!enrollSuccess) return undefined;
    const timer = setTimeout(() => setEnrollSuccess(null), 5000);
    return () => clearTimeout(timer);
  }, [enrollSuccess]);

  const handleRefresh = () => {
    if (loading) return;
    loadStudentData();
  };

  const handleLogout = () => {
    localStorage.removeItem("Token");
    dispatch(setAuthState(false, null, null));
    dispatch(setStudentProfile(null));
    dispatch(setStudentPrograms([]));
    dispatch(setStudentAssignments([]));
    window.location.href = "/login";
  };

  const handleEnroll = async (programId) => {
    if (!token || !programId) return;
    try {
      setEnrollingId(programId);
      const response = await enrollInProgram(token, programId);
      const message = response?.message || "Enrolled successfully";
      const enrollment = response?.enrollment;
      const updatedEnrolled = response?.enrolledPrograms;

      const targetId = normaliseId(programId);
      const enrollmentId = getProgramKey(enrollment);

      let updatedPrograms = Array.isArray(programs) ? [...programs] : [];
      let matched = false;

      updatedPrograms = updatedPrograms.map((program) => {
        const programKey = getProgramKey(program);
        if (programKey === targetId || (enrollmentId && programKey === enrollmentId)) {
          matched = true;
          return {
            ...program,
            ...enrollment,
            isEnrolled: true,
          };
        }
        return program;
      });

      if (enrollment) {
        const alreadyPresent = updatedPrograms.some(
          (program) => getProgramKey(program) === (enrollmentId || targetId)
        );
        if (!alreadyPresent) {
          updatedPrograms = [...updatedPrograms, { ...enrollment, isEnrolled: true }];
        }
      } else if (!matched) {
        updatedPrograms = updatedPrograms.map((program) =>
          getProgramKey(program) === targetId
            ? {
                ...program,
                isEnrolled: true,
              }
            : program
        );
      }

      dispatch(setStudentPrograms(updatedPrograms));

      if (profile) {
        let nextEnrolledPrograms;
        if (Array.isArray(updatedEnrolled) && updatedEnrolled.length > 0) {
          nextEnrolledPrograms = updatedEnrolled.map((program) => ({
            ...program,
            isEnrolled: true,
          }));
        } else if (enrollment) {
          const existing = Array.isArray(profile.enrolledPrograms)
            ? profile.enrolledPrograms
            : [];
          const exists = existing.some(
            (program) => getProgramKey(program) === (enrollmentId || targetId)
          );
          nextEnrolledPrograms = exists
            ? existing
            : [...existing, { ...enrollment, isEnrolled: true }];
        } else {
          nextEnrolledPrograms = profile.enrolledPrograms || [];
        }

        dispatch(
          setStudentProfile({
            ...profile,
            enrolledPrograms: nextEnrolledPrograms,
          })
        );
      }

      const existingProgram = Array.isArray(programs)
        ? programs.find(
            (program) => getProgramKey(program) === (enrollmentId || targetId || "")
          )
        : null;

      const programName = enrollment?.name || existingProgram?.name || "Selected program";
      showToast(message, "success");
      setEnrollSuccess({
        message,
        programName,
      });
    } catch (error) {
      const message =
        error?.message ||
        error?.response?.data?.message ||
        "Unable to enrol in this program right now";
      showToast(message, "error");
    } finally {
      setEnrollingId(null);
    }
  };

  const averageScoreLabel =
    averageScore === null || averageScore === undefined ? "--" : `${averageScore}%`;

  const nextProgramRange = nextProgram
    ? formatDateRange(nextProgram.startDate, nextProgram.endDate)
    : "Choose a program to get started";

  const locationLabel = (program) => {
    if (program?.venue && program?.location) {
      return `${program.venue}, ${program.location}`;
    }
    return program?.venue || program?.location || "Location TBA";
  };

  const renderAssignmentsPanel = () => (
    <section className="student-dashboard__panel student-dashboard__panel--assignments">
      <div className="student-dashboard__panel-header">
        <div>
          <h2>AI Assignments</h2>
          <p>Review the latest tasks generated for you.</p>
        </div>
        <span className="student-dashboard__badge student-dashboard__badge--count">
          {pendingAssignments.length} Tasks
        </span>
      </div>
      {loading && <div className="student-dashboard__loading">Syncing assignments...</div>}
      <div className="student-dashboard__assignment-container">
        {pendingAssignments.length === 0 && !loading ? (
          <div className="student-dashboard__empty">
            You're all caught up! New assignments will appear here.
          </div>
        ) : (
          <StudentDashboardAssignments assignments={pendingAssignments} />
        )}
      </div>
    </section>
  );

  const renderProgramsPanel = () => (
    <section className="student-dashboard__panel student-dashboard__panel--programs">
      <div className="student-dashboard__panel-header">
        <div>
          <h2>Programs for you</h2>
          <p>Browse upcoming cohorts, see who is teaching, and enroll in a click.</p>
        </div>
        <span className="student-dashboard__badge">
          {enrolledCount} enrolled • {totalProgramsCount} total
        </span>
      </div>

      {programError && (
        <div className="student-dashboard__error-banner" role="alert">
          <div>
            <strong>Programs unavailable</strong>
            <p>{programError}</p>
          </div>
          <button
            type="button"
            className="student-dashboard__retry"
            onClick={async () => {
              if (!token) return;
              try {
                setProgramError(null);
                await getStudentPrograms(token, dispatch);
              } catch (error) {
                setProgramError(
                  error?.message || error?.response?.data?.message || "Unable to load programs"
                );
              }
            }}
          >
            <RefreshCcw size={16} /> Try Again
          </button>
        </div>
      )}

      {loading && !programError && (
        <div className="student-dashboard__loading">Updating program catalogue...</div>
      )}

      {enrollSuccess && (
        <div className="student-dashboard__success-banner" role="status">
          <div className="student-dashboard__success-content">
            <strong>Enrollment confirmed</strong>
            <p>
              {enrollSuccess.programName}: {enrollSuccess.message}
            </p>
          </div>
          <button
            type="button"
            className="student-dashboard__success-dismiss"
            onClick={() => setEnrollSuccess(null)}
            aria-label="Dismiss enrollment success message"
          >
            Close
          </button>
        </div>
      )}

      <div className="student-dashboard__program-section">
        <div className="student-dashboard__program-section-header">
          <h3>Available Programs</h3>
        </div>
        {availablePrograms.length === 0 && !loading && !programError ? (
          <div className="student-dashboard__empty">
            No open programs right now. Check back soon or review your current enrollments.
          </div>
        ) : availablePrograms.length > 0 ? (
          <ul className="student-dashboard__program-list">
            {availablePrograms.map((program) => (
              <li key={program.id || program._id} className="student-dashboard__program-card">
                <div className="student-dashboard__program-head">
                  <h4>{program.name}</h4>
                  <span
                    className={`student-dashboard__program-status student-dashboard__program-status--${normaliseStatus(
                      program.status || program.programStatus || "Scheduled"
                    )}`}
                  >
                    {program.status || program.programStatus || "Scheduled"}
                  </span>
                </div>
                {program.description ? (
                  <p className="student-dashboard__program-description">{program.description}</p>
                ) : (
                  <p className="student-dashboard__program-description student-dashboard__program-description--muted">
                    No description available yet.
                  </p>
                )}
                <div className="student-dashboard__program-meta">
                  <span className="student-dashboard__program-meta-item">
                    <CalendarRange size={16} />
                    {formatDateRange(program.startDate, program.endDate)}
                  </span>
                  <span className="student-dashboard__program-meta-item">
                    <MapPin size={16} />
                    {locationLabel(program)}
                  </span>
                </div>
                <div className="student-dashboard__program-footer">
                  <div className="student-dashboard__program-trainer">
                    <UserCircle size={20} />
                    <div>
                      <strong>{program.trainer?.name || "Instructor TBA"}</strong>
                      <small>
                        {program.trainer?.specialization ||
                          program.trainer?.email ||
                          "Details coming soon"}
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="student-dashboard__enroll-button"
                    onClick={() => handleEnroll(program.id || program._id)}
                    disabled={enrollingId === (program.id || program._id) || loading}
                  >
                    {enrollingId === (program.id || program._id) ? "Enrolling..." : "Enroll"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="student-dashboard__program-section">
        <div className="student-dashboard__program-section-header">
          <h3>Your Enrollments</h3>
        </div>
        {enrolledPrograms.length === 0 ? (
          <div className="student-dashboard__empty">
            You're not enrolled in any programs yet. Enroll in a program to see it here.
          </div>
        ) : (
          <ul className="student-dashboard__program-list">
            {enrolledPrograms.map((program) => (
              <li key={program.id || program._id} className="student-dashboard__program-card">
                <div className="student-dashboard__program-head">
                  <h4>{program.name}</h4>
                  <span className="student-dashboard__program-status student-dashboard__program-status--enrolled">
                    Enrolled
                  </span>
                </div>
                {program.description ? (
                  <p className="student-dashboard__program-description">{program.description}</p>
                ) : (
                  <p className="student-dashboard__program-description student-dashboard__program-description--muted">
                    No description available yet.
                  </p>
                )}
                <div className="student-dashboard__program-meta">
                  <span className="student-dashboard__program-meta-item">
                    <CalendarRange size={16} />
                    {formatDateRange(program.startDate, program.endDate)}
                  </span>
                  <span className="student-dashboard__program-meta-item">
                    <MapPin size={16} />
                    {locationLabel(program)}
                  </span>
                </div>
                <div className="student-dashboard__program-footer">
                  <div className="student-dashboard__program-trainer">
                    <UserCircle size={20} />
                    <div>
                      <strong>{program.trainer?.name || "Instructor TBA"}</strong>
                      <small>
                        {program.trainer?.specialization ||
                          program.trainer?.email ||
                          "Details coming soon"}
                      </small>
                    </div>
                  </div>
                  <div className="student-dashboard__enrolled-pill">Enrolled</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );

  const renderTutorPanel = () => (
    <section className="student-dashboard__panel student-dashboard__panel--tutor">
      <div className="student-dashboard__panel-header">
        <div>
          <h2>AI Study Buddy</h2>
          <p>Get instant guidance, clarifications, and revision prompts.</p>
        </div>
      </div>
      <StudentAITutor />
    </section>
  );

  const renderChatPanel = () => (
    <section className="student-dashboard__panel student-dashboard__panel--chat">
      <div className="student-dashboard__panel-header">
        <div>
          <h2>Cohort Chat</h2>
          <p>Collaborate with your trainer and fellow learners.</p>
        </div>
      </div>
      <ProgramChat token={token} role="student" />
    </section>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case "assignments":
        return renderAssignmentsPanel();
      case "programs":
        return renderProgramsPanel();
      case "chat":
        return renderChatPanel();
      case "tutor":
        return renderTutorPanel();
      default:
        return null;
    }
  };

  return (
    <div className="student-dashboard">
      <div className="student-dashboard__hero">
        <div className="student-dashboard__hero-overlay" />
        <div className="student-dashboard__hero-content">
          <div className="student-dashboard__hero-left">
            <div className="student-dashboard__crumbs">
              <span className="student-dashboard__crumb">Student</span>
              <span className="student-dashboard__crumb">Dashboard</span>
            </div>
            <h1>
              Welcome back, <span>{displayName}</span>
            </h1>
            <p>
              Track your learning journey, stay on top of assignments, and join programs guided by
              expert trainers.
            </p>
            <div className="student-dashboard__hero-tags">
              <span>Student ID #{studentId}</span>
              <span>{pendingAssignments.length} Pending Assignments</span>
              <span>{averageScoreLabel} Recent Score</span>
            </div>
            <div className="student-dashboard__hero-actions">
              <button
                type="button"
                className="student-dashboard__cta"
                onClick={() => setActiveTab("programs")}
              >
                Explore Programs
              </button>
              <button type="button" className="student-dashboard__logout" onClick={handleLogout}>
                Log out
              </button>
            </div>
          </div>
          <div className="student-dashboard__hero-highlights">
            {HERO_HIGHLIGHTS.map((item) => (
              <article key={item.title} className="student-dashboard__hero-card">
                <item.icon size={22} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      <div className="student-dashboard__actions-bar">
        <div className="student-dashboard__tabs" role="tablist">
          {DASHBOARD_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`student-dashboard__tab ${activeTab === tab.key ? "student-dashboard__tab--active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="student-dashboard__refresh student-dashboard__refresh--accent"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCcw size={18} />
          {loading ? "Syncing..." : "Refresh data"}
        </button>
      </div>

      <section className="student-dashboard__insight-row">
        <article className="student-dashboard__insight-card">
          <div className="student-dashboard__insight-icon student-dashboard__insight-icon--green">
            <CheckCircle2 size={22} />
          </div>
          <div>
            <p>Completed tasks</p>
            <h2>{completedTasks}</h2>
            <small>Total tasks you've successfully finished</small>
          </div>
        </article>
        <article className="student-dashboard__insight-card">
          <div className="student-dashboard__insight-icon student-dashboard__insight-icon--orange">
            <Clock size={22} />
          </div>
          <div>
            <p>In progress</p>
            <h2>{pendingTasks}</h2>
            <small>Assignments awaiting your attention</small>
          </div>
        </article>
        <article className="student-dashboard__insight-card">
          <div className="student-dashboard__insight-icon student-dashboard__insight-icon--blue">
            <ClipboardList size={22} />
          </div>
          <div>
            <p>Completion rate</p>
            <h2>{completionRate}%</h2>
            <small>Keep your momentum going!</small>
          </div>
          <div className="student-dashboard__progress">
            <div className="student-dashboard__progress-bar" style={{ width: `${completionRate}%` }} />
          </div>
        </article>
        <article className="student-dashboard__insight-card">
          <div className="student-dashboard__insight-icon student-dashboard__insight-icon--purple">
            <CalendarRange size={22} />
          </div>
          <div>
            <p>Next program</p>
            <h2>{nextProgram?.name || "Explore programs"}</h2>
            <small>{nextProgramRange}</small>
          </div>
        </article>
      </section>

      <main className="student-dashboard__body">
        {renderTabContent()}
      </main>
    </div>
  );
}
