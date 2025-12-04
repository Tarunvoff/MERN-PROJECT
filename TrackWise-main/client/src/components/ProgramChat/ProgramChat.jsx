import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { MessageCircle, RefreshCcw, Send, Users } from "lucide-react";
import { useChatRooms, useChatMessages } from "../../hooks/useChatApi";
import "./ProgramChat.css";

function formatTimestamp(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
}

export default function ProgramChat({ token, role = "student" }) {
  const [selectedProgramId, setSelectedProgramId] = useState(null);
  const [draft, setDraft] = useState("");
  const messagesEndRef = useRef(null);

  const { rooms, loading: roomsLoading, error: roomsError, refresh: refreshRooms } = useChatRooms(token, Boolean(token));

  const { room, messages, loading: messagesLoading, error: messagesError, sendMessage, refresh: refreshMessages } = useChatMessages(
    token,
    selectedProgramId,
    { poll: true }
  );

  useEffect(() => {
    if (!selectedProgramId && rooms.length) {
      setSelectedProgramId(rooms[0].programId);
    }
  }, [rooms, selectedProgramId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = useCallback(async () => {
    if (!draft.trim()) return;
    const pending = draft;
    setDraft("");
    await sendMessage(pending);
  }, [draft, sendMessage]);

  const composerDisabled = !selectedProgramId || messagesLoading;

  const emptyStateLabel = useMemo(() => {
    if (roomsLoading) return "Loading chat rooms...";
    if (roomsError) return roomsError;
    if (!rooms.length) {
      if (role === "trainer") {
        return "You don't have any assigned program chats yet.";
      }
      return "No program chats available. Enroll in a program to start chatting.";
    }
    return "";
  }, [roomsLoading, roomsError, rooms.length, role]);

  return (
    <div className="program-chat">
      <aside className="program-chat__sidebar">
        <header className="program-chat__sidebar-header">
          <h3>
            <Users size={18} /> Program Chats
          </h3>
          <button type="button" onClick={refreshRooms} disabled={roomsLoading} className="program-chat__refresh">
            <RefreshCcw size={16} />
          </button>
        </header>
        {emptyStateLabel ? (
          <p className="program-chat__placeholder">{emptyStateLabel}</p>
        ) : (
          <ul className="program-chat__room-list">
            {rooms.map((item) => (
              <li key={item.programId}>
                <button
                  type="button"
                  onClick={() => setSelectedProgramId(item.programId)}
                  className={`program-chat__room ${selectedProgramId === item.programId ? "program-chat__room--active" : ""}`}
                >
                  <div className="program-chat__room-title">{item.programName}</div>
                  <div className="program-chat__room-meta">
                    {item.trainerName && <span>Trainer: {item.trainerName}</span>}
                    {item.lastMessage && <span>Last: {item.lastMessage.senderName}</span>}
                  </div>
                  {item.lastMessageAt && <time>{formatTimestamp(item.lastMessageAt)}</time>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="program-chat__conversation" aria-live="polite">
        {selectedProgramId ? (
          <>
            <header className="program-chat__conversation-header">
              <div>
                <h2>
                  <MessageCircle size={20} />
                  {room?.programName || "Program Conversation"}
                </h2>
                {room?.trainerName && <p>Trainer: {room.trainerName}</p>}
              </div>
              <button type="button" onClick={refreshMessages} className="program-chat__refresh" disabled={messagesLoading}>
                <RefreshCcw size={16} />
              </button>
            </header>

            <div className="program-chat__messages">
              {messagesLoading && !messages.length ? (
                <div className="program-chat__status">Loading messages…</div>
              ) : null}
              {messagesError && <div className="program-chat__error">{messagesError}</div>}
              {!messagesLoading && messages.length === 0 ? (
                <div className="program-chat__placeholder">Be the first to say hi to your cohort! 🎉</div>
              ) : null}

              {messages.map((msg) => (
                <article
                  key={msg.id}
                  className={`program-chat__bubble program-chat__bubble--${msg.senderRole === "trainer" ? "trainer" : "student"}`}
                >
                  <header className="program-chat__bubble-header">
                    <span>{msg.senderName}</span>
                    <time>{formatTimestamp(msg.createdAt)}</time>
                  </header>
                  {msg.deletedAt ? (
                    <p className="program-chat__bubble-deleted">This message was removed.</p>
                  ) : (
                    <p>{msg.message}</p>
                  )}
                </article>
              ))}
              <span ref={messagesEndRef} />
            </div>

            <form
              className="program-chat__composer"
              onSubmit={(event) => {
                event.preventDefault();
                handleSend();
              }}
            >
              <textarea
                placeholder="Share progress, ask a question, or cheer on your cohort…"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                rows={3}
                disabled={composerDisabled}
              />
              <button type="submit" disabled={composerDisabled || !draft.trim()}>
                {messagesLoading ? <RefreshCcw size={18} className="spin" /> : <Send size={18} />}
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="program-chat__empty">Select a program to open the chat.</div>
        )}
      </section>
    </div>
  );
}

ProgramChat.propTypes = {
  token: PropTypes.string,
  role: PropTypes.oneOf(["student", "trainer"]),
};
