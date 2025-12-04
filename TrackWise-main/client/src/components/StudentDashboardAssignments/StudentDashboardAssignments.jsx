import PropTypes from "prop-types";
import "./studentDashboardAssignments.css";

export default function StudentDashboardAssignments({ assignments }) {
  if (!assignments?.length) {
    return (
      <div className="student-assignment-empty">
        You're all caught up! New assignments will appear here.
      </div>
    );
  }

  return (
    <ul className="student-assignment-list">
      {assignments.map((task) => (
        <li key={task.id || task.taskId} className="student-assignment-item">
          <div className="student-assignment-header">
            <h3>{task.title}</h3>
            {task.difficulty && <span className="student-assignment-badge difficulty">{task.difficulty}</span>}
          </div>
          <div className="student-assignment-meta">
            <span>{task.topic || "General"}</span>
            {task.type && <span className="student-assignment-badge subtle">{task.type}</span>}
            {task.createdAt && <span>{new Date(task.createdAt).toLocaleString()}</span>}
          </div>
          {task.questionCount ? (
            <div className="student-assignment-footer">
              {task.questionCount} question{task.questionCount > 1 ? "s" : ""}
              {task.taskId && <span className="student-assignment-id">#{task.taskId}</span>}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

StudentDashboardAssignments.propTypes = {
  assignments: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      taskId: PropTypes.string,
      title: PropTypes.string,
      difficulty: PropTypes.string,
      type: PropTypes.string,
      topic: PropTypes.string,
      questionCount: PropTypes.number,
      createdAt: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.instanceOf(Date)]),
    })
  ),
};
