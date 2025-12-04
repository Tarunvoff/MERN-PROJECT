import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MessageCircle,
  Send,
  Sparkles,
  History,
  Lightbulb,
  Loader2,
  RefreshCcw,
  Plus,
} from "lucide-react";
import { useSelector } from "react-redux";
import { askAITutor } from "../../services/AIOperations";
import { showToast } from "../../hooks/useToast";
import "./StudentAITutor.css";

const SUGGESTED_PROMPTS = [
  "Explain my current assignment",
  "Give me a hint without the answer",
  "Summarize what I learned this week",
  "What should I revise next?",
];

const generateSessionId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `session_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
};

const deriveTitleFromPrompt = (prompt) => {
  if (!prompt) return "New chat";
  const normalised = prompt.trim().replace(/\s+/g, " ");
  if (!normalised) return "New chat";
  const truncated = normalised.length > 48 ? `${normalised.slice(0, 45)}…` : normalised;
  return truncated.charAt(0).toUpperCase() + truncated.slice(1);
};

const formatSessionUpdatedAt = (value) => {
  if (!value) return "Just now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Just now";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function StudentAITutor() {
  const token = localStorage.getItem("Token");
  const studentId = useSelector((state) => state.auth.id);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const storageKey = useMemo(
    () => (studentId ? `aiTutorSessions_${studentId}` : "aiTutorSessions_guest"),
    [studentId]
  );

  const createSession = useCallback(() => {
    const now = new Date().toISOString();
    return {
      id: generateSessionId(),
      title: "New chat",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
  }, []);

  const persistSessions = useCallback(
    (updater) => {
      setSessions((previous) => {
        const nextSessions = typeof updater === "function" ? updater(previous) : updater;
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(storageKey, JSON.stringify(nextSessions));
          } catch (error) {
            console.warn("Failed to persist AI tutor history", error);
          }
        }
        return nextSessions;
      });
    },
    [storageKey]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    let initialSessions = [];
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          initialSessions = parsed;
        }
      } catch (error) {
        console.warn("Failed to parse AI tutor history", error);
      }
    }

    if (initialSessions.length === 0) {
      initialSessions = [createSession()];
      localStorage.setItem(storageKey, JSON.stringify(initialSessions));
    }

    setSessions(initialSessions);
    setActiveSessionId(initialSessions[0]?.id ?? null);
    setSessionsLoaded(true);
  }, [storageKey, createSession]);

  useEffect(() => {
    if (!sessionsLoaded) return;
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [sessionsLoaded, activeSessionId, sessions]);

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const conversation = activeSession?.messages ?? [];

  const ensureActiveSession = useCallback(() => {
    if (activeSessionId) return activeSessionId;
    const newSession = createSession();
    persistSessions((previous) => [newSession, ...previous]);
    setActiveSessionId(newSession.id);
    return newSession.id;
  }, [activeSessionId, createSession, persistSessions]);

  const addMessagesToSession = useCallback(
    (sessionId, turns, options = {}) => {
      const timestamp = new Date().toISOString();
      persistSessions((previous) => {
        let found = false;
        const updated = previous.map((session) => {
          if (session.id !== sessionId) return session;
          found = true;
          const existingMessages = Array.isArray(session.messages) ? session.messages : [];
          const shouldRename =
            options.title && (session.title === "New chat" || existingMessages.length === 0);
          return {
            ...session,
            title: shouldRename ? options.title : session.title,
            messages: [...existingMessages, ...turns],
            updatedAt: timestamp,
          };
        });

        if (!found) {
          updated.unshift({
            id: sessionId,
            title: options.title || "New chat",
            messages: [...turns],
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        }

        return updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      });
    },
    [persistSessions]
  );

  const removeLastMessageFromSession = useCallback(
    (sessionId) => {
      const timestamp = new Date().toISOString();
      persistSessions((previous) =>
        previous
          .map((session) => {
            if (session.id !== sessionId) return session;
            const nextMessages = Array.isArray(session.messages)
              ? session.messages.slice(0, -1)
              : [];
            return {
              ...session,
              title: nextMessages.length === 0 ? "New chat" : session.title,
              messages: nextMessages,
              updatedAt: timestamp,
            };
          })
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      );
    },
    [persistSessions]
  );

  const handleNewSession = useCallback(() => {
    const newSession = createSession();
    persistSessions((previous) => [newSession, ...previous]);
    setActiveSessionId(newSession.id);
    setMessage("");
    setLastError(null);
  }, [createSession, persistSessions]);

  const handleSelectSession = useCallback(
    (sessionId) => {
      if (sessionId === activeSessionId) return;
      setActiveSessionId(sessionId);
      setMessage("");
      setLastError(null);
    },
    [activeSessionId]
  );

  const handleSend = async (prompt) => {
    const content = (prompt ?? message).trim();
    if (!content) return;

    if (!token || !studentId) {
      showToast("Authentication required to talk to AI tutor", "error");
      return;
    }

    const sessionId = ensureActiveSession();
    const timestamp = new Date().toISOString();

    const studentTurn = {
      role: "student",
      text: content,
      timestamp,
    };

    addMessagesToSession(sessionId, [studentTurn], {
      title: deriveTitleFromPrompt(content),
    });
    setMessage("");
    setLastError(null);

    try {
      setLoading(true);
      const response = await askAITutor(token, { studentId, message: content });
      if (!response?.success) {
        throw new Error(response?.message || "Tutor could not respond");
      }

      const tutorTurn = {
        role: "tutor",
        text: response.reply,
        sources: response.source || [],
        timestamp: new Date().toISOString(),
      };

      addMessagesToSession(sessionId, [tutorTurn]);
    } catch (error) {
      const apiMessage = error?.response?.data?.message;
      const messageText = error?.message || apiMessage || "Unable to reach AI tutor";
      const isServiceUnavailable =
        error?.response?.status === 503 ||
        error?.status === 503 ||
        /model is overloaded/i.test(messageText) ||
        /try again later/i.test(messageText);

      setLastError({
        text: isServiceUnavailable
          ? "Gemini is currently overloaded. Please try again in a moment."
          : messageText,
        retryPrompt: content,
        isServiceUnavailable,
        sessionId,
      });

      if (!isServiceUnavailable) {
        removeLastMessageFromSession(sessionId);
      }

      showToast(
        isServiceUnavailable
          ? "Tutor is busy right now. We saved your question so you can resend shortly."
          : messageText,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    handleSend();
  };

  const canRetry = useMemo(
    () => Boolean(lastError?.retryPrompt) && !loading && lastError?.sessionId === activeSessionId,
    [lastError, loading, activeSessionId]
  );

  const isHistoryEmpty = useMemo(
    () => sessions.every((session) => !session.messages || session.messages.length === 0),
    [sessions]
  );

  const conversationEndRef = useRef(null);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.length, loading, activeSessionId]);

  return (
    <div className="ai-tutor">
      <aside className="ai-tutor__sidebar">
        <div className="ai-tutor__sidebar-header">
          <h3>Conversations</h3>
          <button type="button" onClick={handleNewSession} className="ai-tutor__new-chat">
            <Plus size={16} /> New chat
          </button>
        </div>
        <div className="ai-tutor__session-list" role="listbox" aria-label="Previous chats">
          {sessions.map((session) => (
            <button
              type="button"
              key={session.id}
              onClick={() => handleSelectSession(session.id)}
              className={`ai-tutor__session ${session.id === activeSessionId ? "ai-tutor__session--active" : ""}`}
              aria-selected={session.id === activeSessionId}
            >
              <span className="ai-tutor__session-title">{session.title || "New chat"}</span>
              <span className="ai-tutor__session-date">{formatSessionUpdatedAt(session.updatedAt)}</span>
            </button>
          ))}
          {isHistoryEmpty && (
            <div className="ai-tutor__session-empty">Your conversations will appear here.</div>
          )}
        </div>
      </aside>

      <div className="ai-tutor__main">
        <header className="ai-tutor__header">
          <div className="ai-tutor__title">
            <MessageCircle size={24} />
            <div>
              <h2>TrackWise AI Tutor</h2>
              <p>Your personalised mentor powered by your recent work.</p>
            </div>
          </div>
          <div className="ai-tutor__insights">
            <div className="ai-tutor__insight-card">
              <History size={18} />
              Context refreshes every question.
            </div>
            <div className="ai-tutor__insight-card">
              <Lightbulb size={18} />
              Ask for hints, explanations, or study plans.
            </div>
          </div>
        </header>

        <section className="ai-tutor__suggestions">
          <span>Suggested prompts</span>
          <div className="ai-tutor__suggestion-list">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                className="ai-tutor__suggestion"
              >
                <Sparkles size={16} />
                {prompt}
              </button>
            ))}
          </div>
        </section>

        <section className="ai-tutor__conversation" aria-live="polite">
          {conversation.length === 0 ? (
            <div className="ai-tutor__placeholder">
              <Sparkles size={36} />
              <p>Start the conversation to receive adaptive guidance on your assignments.</p>
            </div>
          ) : (
            conversation.map((turn, index) => (
              <article
                key={`${turn.role}-${index}-${turn.timestamp}`}
                className={`ai-tutor__message ai-tutor__message--${turn.role}`}
              >
                <div className="ai-tutor__message-header">
                  <span>{turn.role === "student" ? "You" : "AI Tutor"}</span>
                  <time dateTime={turn.timestamp}>
                    {new Date(turn.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </time>
                </div>
                <p>{turn.text}</p>
                {turn.sources?.length ? (
                  <div className="ai-tutor__sources">
                    Sources:
                    {turn.sources.map((source) => (
                      <span key={source} className="ai-tutor__source-tag">
                        {source}
                      </span>
                    ))}
                  </div>
                ) : null}
              </article>
            ))
          )}
          {loading && (
            <div className="ai-tutor__loading">
              <Loader2 className="spin" size={20} />
              Synthesizing answer from your context...
            </div>
          )}
          {lastError && (
            <div className="ai-tutor__error-banner" role="status">
              <div>
                <strong>
                  {lastError.isServiceUnavailable
                    ? "Tutor temporarily unavailable"
                    : "Something went wrong"}
                </strong>
                <p>{lastError.text}</p>
              </div>
              {canRetry && (
                <button
                  type="button"
                  onClick={() => handleSend(lastError.retryPrompt)}
                  className="ai-tutor__retry"
                >
                  <RefreshCcw size={16} /> Try again
                </button>
              )}
            </div>
          )}
          <span ref={conversationEndRef} />
        </section>

        <form className="ai-tutor__composer" onSubmit={handleSubmit}>
          <textarea
            placeholder="Ask a question, request a hint, or summarise your understanding..."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={3}
            disabled={loading}
          />
          <button type="submit" disabled={loading || message.trim() === ""}>
            {loading ? <Loader2 className="spin" size={18} /> : <Send size={18} />}
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
