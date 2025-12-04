import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  Wand2,
  Save,
  Loader2,
  X,
  Sparkles,
} from "lucide-react";
import { generateTaskPreview, saveGeneratedTask } from "../../services/AIOperations";
import { handleGetTrainerData } from "../../services/TrainerOperations";
import { showToast } from "../../hooks/useToast";
import "./TrainerTaskGenerator.css";

const TOPICS = [
  "DSA",
  "DBMS",
  "Web Development",
  "Operating Systems",
  "Computer Networks",
  "Python",
  "Machine Learning",
  "System Design",
  "Cloud Computing",
];

const TASK_TYPES = ["Coding", "Quiz", "Assignment", "Interview"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const QUESTION_COUNTS = [3, 5, 8, 10, 12];

export default function TrainerTaskGenerator({ onTaskSaved }) {
  const dispatch = useDispatch();
  const token = localStorage.getItem("Token");
  const trainerId = useSelector((state) => state.auth.id);

  const [isOpen, setIsOpen] = useState(false);
  const [formState, setFormState] = useState({
    topic: "DSA",
    difficulty: "Medium",
    questionCount: 5,
    taskType: "Coding",
    studentId: "",
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const closePanel = () => {
    setIsOpen(false);
    setPreview(null);
  };

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleGenerate = async () => {
    if (!token || !trainerId) {
      showToast("Authentication required to generate tasks", "error");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        topic: formState.topic,
        difficulty: formState.difficulty,
        questionCount: Number(formState.questionCount),
        taskType: formState.taskType,
      };

      if (formState.studentId.trim()) {
        payload.studentId = formState.studentId.trim();
      }

      const response = await generateTaskPreview(token, payload);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to generate task");
      }
      setPreview(response.preview);
      showToast("AI task draft ready!", "success");
    } catch (error) {
      const message = error?.message || error?.response?.data?.message || "Unable to generate task";
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    try {
      setSaving(true);
      const payload = {
        topic: formState.topic,
        difficulty: formState.difficulty,
        questionCount: Number(formState.questionCount),
        taskType: formState.taskType,
      };
      if (formState.studentId.trim()) {
        payload.studentId = formState.studentId.trim();
      }

      const response = await saveGeneratedTask(token, payload, preview);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to save task");
      }

      showToast("AI task saved successfully", "success");
      await handleGetTrainerData(token, trainerId, dispatch);
      if (typeof onTaskSaved === "function") {
        await onTaskSaved();
      }
      closePanel();
    } catch (error) {
      const message = error?.message || error?.response?.data?.message || "Unable to save task";
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ai-task-generator">
      <button className="ai-task-generator__button" onClick={handleOpen}>
        <Sparkles size={18} />
        Generate Task
      </button>

      {isOpen && (
        <div className="ai-task-generator__modal">
          <div className="ai-task-generator__panel">
            <div className="ai-task-generator__header">
              <div className="ai-task-generator__title">
                <Wand2 size={20} />
                AI Task Generator
              </div>
              <button className="ai-task-generator__close" onClick={closePanel}>
                <X size={18} />
              </button>
            </div>

            <div className="ai-task-generator__content">
              <div className="ai-task-generator__form">
                <label>
                  Topic
                  <select name="topic" value={formState.topic} onChange={handleChange}>
                    {TOPICS.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Difficulty
                  <select
                    name="difficulty"
                    value={formState.difficulty}
                    onChange={handleChange}
                  >
                    {DIFFICULTIES.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Number of Questions
                  <select
                    name="questionCount"
                    value={formState.questionCount}
                    onChange={handleChange}
                  >
                    {QUESTION_COUNTS.map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Task Type
                  <select name="taskType" value={formState.taskType} onChange={handleChange}>
                    {TASK_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Student ID (optional)
                  <input
                    type="text"
                    name="studentId"
                    placeholder="Link performance for adaptive difficulty"
                    value={formState.studentId}
                    onChange={handleChange}
                  />
                </label>

                <button
                  className="ai-task-generator__generate"
                  onClick={handleGenerate}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="spin" size={18} />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Wand2 size={18} />
                      Generate Draft
                    </>
                  )}
                </button>
              </div>

              <div className="ai-task-generator__preview">
                {preview ? (
                  <>
                    <div className="ai-task-generator__preview-header">
                      <h3>{preview.title}</h3>
                      <span className="tag">{preview.difficulty}</span>
                      <span className="tag tag--secondary">{preview.taskType}</span>
                    </div>
                    <p className="ai-task-generator__description">{preview.description}</p>
                    <div className="ai-task-generator__question-list">
                      {preview.questions.map((item, index) => (
                        <div key={index} className="ai-task-generator__question">
                          <div className="ai-task-generator__question-title">
                            Q{index + 1}. {item.question}
                          </div>
                          {item.sampleAnswer && (
                            <div className="ai-task-generator__answer">
                              <strong>Sample Answer:</strong> {item.sampleAnswer}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <button
                      className="ai-task-generator__save"
                      onClick={handleSave}
                      disabled={saving}
                    >
                      {saving ? (
                        <>
                          <Loader2 className="spin" size={18} />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save size={18} />
                          Save Task
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <div className="ai-task-generator__empty">
                    <Wand2 size={24} />
                    <p>Configure the filters and generate a draft to preview AI-created tasks.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
