import config from "../../config";
import http from "@canmingir/link/platform/http";
import { io } from "socket.io-client";
import { publish } from "@nucleoidai/react-event";
import { readSessions } from "./useChatSessions";
import { storage } from "@nucleoidjs/webstorage";

import { useCallback, useEffect, useRef, useState } from "react";

function getLastSessionId(agentId: string): string | null {
  const sessions = readSessions();
  const match = sessions.find((s) => s.agentId === agentId);
  return match?.sessionId ?? null;
}

function useSession(
  agentId,
  { debug = false, enabled = true }: { debug?: boolean; enabled?: boolean } = {}
) {
  const savedSessionId = agentId ? getLastSessionId(agentId) : null;

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sessionId, setSessionId] = useState(savedSessionId);
  const socketRef = useRef(null);

  const { host, path } = config.socket;

  const token = storage.get("link", "accesstoken");

  useEffect(
    () => {
      if (!enabled) return;

      const existingSessionId = agentId ? getLastSessionId(agentId) : null;

      socketRef.current = io(host, {
        path,
        auth: { token },
        query: {
          agentId,
          ...(existingSessionId ? { sessionId: existingSessionId } : {}),
          ...(debug ? { debug: "true" } : {}),
        },
      });

      const socket = socketRef.current;

      socket.on("connect", () => {
        console.log("Connected to socket server");
      });

      socket.on("session_started", ({ sessionId: id }) => {
        setSessionId(id);
      });

      socket.on("ai_message", ({ content }) => {
        setConversations((prev) => [
          ...prev,
          { role: "AI", content, createdAt: new Date().toISOString() },
        ]);
        publish("AI_RESPONDED", { content, createdAt: Date.now() });
      });

      socket.on("error_message", ({ message }) => {
        setError(message);
        publish("AI_ERROR", { message });
      });

      return () => {
        socket.off("connect");
        socket.off("session_started");
        socket.off("ai_message");
        socket.off("error_message");
        socket.disconnect();
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled]
  );

  const sendMessage = useCallback((content) => {
    setLoading(true);
    socketRef.current.emit("customer_message", { content }, (response) => {
      if (response.error) {
        setError(response.error);
      } else {
        publish("CONVERSATION_SENT", response.data);
        setConversations((prev) => [
          ...prev,
          { role: "USER", content, createdAt: new Date().toISOString() },
        ]);
      }
      setLoading(false);
    });
  }, []);

  const sendVariables = useCallback(
    (variables: Record<string, unknown>) =>
      new Promise<void>((resolve, reject) => {
        const content = JSON.stringify(variables);
        setLoading(true);
        socketRef.current.emit(
          "variables_message",
          { variables },
          (response) => {
            setLoading(false);
            if (response?.status !== "success") {
              reject(new Error(response?.error || "Failed to send JSON"));
              return;
            }
            setConversations([
              { role: "USER", content, createdAt: new Date().toISOString() },
            ]);
            publish("CONVERSATION_SENT", { createdAt: Date.now() });
            resolve();
          }
        );
      }),
    []
  );

  const switchSession = useCallback((targetSessionId: string) => {
    return new Promise<void>((resolve, reject) => {
      socketRef.current.emit(
        "switch_session",
        { sessionId: targetSessionId },
        (response) => {
          if (response.status === "success") {
            setSessionId(targetSessionId);
            resolve();
          } else {
            reject(new Error(response.error || "Failed to switch session"));
          }
        }
      );
    });
  }, []);

  const createSession = useCallback(
    (blueprintId?: string, environmentId?: string) => {
      if (socketRef.current) {
        socketRef.current.off("connect");
        socketRef.current.off("session_started");
        socketRef.current.off("ai_message");
        socketRef.current.off("error_message");
        socketRef.current.disconnect();
      }

      setConversations([]);
      setSessionId(null);

      const newSocket = io(host, {
        path,
        auth: { token },
        query: {
          agentId,
          ...(blueprintId ? { blueprintId } : {}),
          ...(environmentId ? { environmentId } : {}),
          ...(debug ? { debug: "true" } : {}),
        },
      });

      newSocket.on("connect", () => {
        console.log("Connected to socket server");
      });

      newSocket.on("session_started", ({ sessionId: id }) => {
        setSessionId(id);
      });

      newSocket.on("ai_message", ({ content }) => {
        setConversations((prev) => [
          ...prev,
          { role: "AI", content, createdAt: new Date().toISOString() },
        ]);
        publish("AI_RESPONDED", { content, createdAt: Date.now() });
      });

      newSocket.on("error_message", ({ message }) => {
        setError(message);
        publish("AI_ERROR", { message });
      });

      socketRef.current = newSocket;
    },
    [agentId, host, path, token, debug]
  );

  const getSession = useCallback(async (id) => {
    if (id) {
      http.get(`/sessions/${id}`).then((response) => {
        setConversations(response.data);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    sessionId,
    getSession,
    loading,
    error,
    conversations,
    sendMessage,
    sendVariables,
    switchSession,
    createSession,
    clearError,
  };
}

export default useSession;
