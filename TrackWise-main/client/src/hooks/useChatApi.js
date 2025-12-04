import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchChatRooms, fetchChatMessages, sendChatMessage } from "../services/ChatOperations";

const POLL_INTERVAL_MS = 8000;

export function useChatRooms(token, enabled = true) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadRooms = useCallback(async () => {
    if (!token || !enabled) return;
    try {
      setLoading(true);
      setError(null);
      const response = await fetchChatRooms(token);
      if (response?.success && Array.isArray(response.rooms)) {
        setRooms(response.rooms);
      } else {
        setRooms([]);
      }
    } catch (err) {
      setError(err?.message || "Unable to load chat rooms");
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, [token, enabled]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  return {
    rooms,
    loading,
    error,
    refresh: loadRooms,
  };
}

export function useChatMessages(token, programId, { poll = true } = {}) {
  const [messages, setMessages] = useState([]);
  const [roomMeta, setRoomMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);
  const latestTimestamp = useMemo(() => messages.slice(-1)[0]?.createdAt, [messages]);

  const loadMessages = useCallback(
    async ({ reset = false } = {}) => {
      if (!token || !programId) return;
      try {
        setLoading(reset);
        setError(null);
        const response = await fetchChatMessages(token, programId, reset ? {} : { after: latestTimestamp });
        if (response?.success) {
          setRoomMeta(response.room || null);
          if (Array.isArray(response.messages)) {
            setMessages((prev) => {
              if (reset) return response.messages;
              const merged = [...prev];
              response.messages.forEach((msg) => {
                if (!merged.some((existing) => existing.id === msg.id)) {
                  merged.push(msg);
                }
              });
              return merged;
            });
          }
        }
      } catch (err) {
        setError(err?.message || "Unable to load messages");
      } finally {
        setLoading(false);
      }
    },
    [token, programId, latestTimestamp]
  );

  useEffect(() => {
    if (!programId) {
      setMessages([]);
      setRoomMeta(null);
      return undefined;
    }
    loadMessages({ reset: true });
    return () => {
      setMessages([]);
      setRoomMeta(null);
      setError(null);
    };
  }, [programId, loadMessages]);

  useEffect(() => {
    if (!poll || !token || !programId) return () => undefined;
    pollRef.current = setInterval(() => {
      loadMessages();
    }, POLL_INTERVAL_MS);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
      }
    };
  }, [poll, token, programId, loadMessages]);

  const sendMessage = useCallback(
    async (content) => {
      if (!token || !programId || !content?.trim()) return null;
      const payload = { message: content.trim() };
      const response = await sendChatMessage(token, programId, payload);
      if (response?.success && response.message) {
        setMessages((prev) => {
          if (prev.some((existing) => existing.id === response.message.id)) {
            return prev;
          }
          return [...prev, response.message];
        });
        return response.message;
      }
      return null;
    },
    [token, programId]
  );

  return {
    room: roomMeta,
    messages,
    loading,
    error,
    refresh: () => loadMessages({ reset: true }),
    sendMessage,
  };
}
