import http from "@canmingir/link/platform/http";
import useApi from "./useApi";
import { useLocation } from "react-router-dom";
import useMessage from "./useMessage";

import { publish, useEvent } from "@nucleoidai/react-event";
import { useCallback, useEffect, useRef, useState } from "react";

type DependencyArray = object[];

const PAGE_SIZE = 50;

const isMessage = (item) => !item.mode;

const sortByDate = (items) =>
  [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

const mergeMessages = (current, incoming) => {
  const byId = new Map(current.map((item) => [item.id, item]));
  incoming.forEach((item) => byId.set(item.id, item));
  return sortByDate([...byId.values()]);
};

function useChat() {
  const { Api } = useApi();
  const location = useLocation();

  const onChatPage = location.pathname === "/chat";

  const { getMessagesByDate, updateMessageStatus } = useMessage();

  const [messageCreated] = useEvent("MESSAGE_CREATED", null);
  const [supervisingAnswered] = useEvent("SUPERVISING_ANSWERED", null);
  const [taskStatus] = useEvent("TASK_STATUS_CHANGED", null);
  const [taskCreated] = useEvent("TASK_CREATED", null);
  const [knowledgeStatusChanged] = useEvent("KNOWLEDGE_STATUS_CHANGED", null);

  const getMessages = (fetchState: DependencyArray = []) => {
    const eventDependencies = [
      messageCreated,
      supervisingAnswered,
      taskStatus,
      taskCreated,
      knowledgeStatusChanged,
    ];

    const { data, loading, error, fetch } = Api(
      () => http.get(`/messages`),
      [...eventDependencies, ...fetchState]
    );

    return {
      data,
      loading,
      error,
      fetch,
    };
  };

  const result = getMessages();
  const [messages, setMessages] = useState([]);
  const hasMoreRef = useRef(false);
  const initializedRef = useRef(false);
  const loadingOlderRef = useRef(false);

  useEffect(() => {
    const data = result.data;
    if (!data) return;

    if (!initializedRef.current) {
      initializedRef.current = true;
      hasMoreRef.current = data.filter(isMessage).length >= PAGE_SIZE;
    }

    setMessages((prevMessages) => mergeMessages(prevMessages, data));
    publish("MESSAGES_LOADED", { messages: sortByDate(data) });
  }, [result.data]);

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const loadOlderMessages = useCallback(async () => {
    if (!hasMoreRef.current || loadingOlderRef.current) return;

    const loaded = messagesRef.current.filter(isMessage).length;
    const page = Math.floor(loaded / PAGE_SIZE) + 1;

    loadingOlderRef.current = true;
    try {
      const { data } = await http.get(
        `/messages?page=${page}&limit=${PAGE_SIZE}`
      );
      hasMoreRef.current = page * PAGE_SIZE < data.total;
      setMessages((prevMessages) => mergeMessages(prevMessages, data.items));
    } catch (error) {
      return;
    } finally {
      loadingOlderRef.current = false;
    }
  }, []);

  const intervalId = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const fetchMessages = async () => {
      const currentMessages = messagesRef.current;
      if (currentMessages.length > 0) {
        let lastMessageDate = null;
        for (let i = currentMessages.length - 1; i >= 0; i--) {
          if (currentMessages[i].status === "READ") {
            lastMessageDate = currentMessages[i].createdAt;
            break;
          }
        }

        if (!lastMessageDate) return;

        const newMessages = await getMessagesByDate(lastMessageDate);
        const oldest = hasMoreRef.current && currentMessages.find(isMessage);
        const filteredMessages = newMessages.filter(
          (newMessage) =>
            !currentMessages.some((message) => message.id === newMessage.id) &&
            (!oldest ||
              new Date(newMessage.createdAt) >= new Date(oldest.createdAt))
        );

        if (filteredMessages.length > 0) {
          setMessages((prevMessages) =>
            [...prevMessages, ...filteredMessages].sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            )
          );
          publish("MESSAGE_LOADED", { message: filteredMessages });
        }

        if (onChatPage && !document.hidden) {
          updateMessageStatus(lastMessageDate);

          const updatedStatus = newMessages.filter(
            (message) => message.status === "READ"
          );

          if (updatedStatus.length > 0) {
            setMessages((prevMessages) => {
              const updated = prevMessages.map((message) => {
                const updatedMessage = updatedStatus.find(
                  (newMessage) => newMessage.id === message.id
                );
                return updatedMessage
                  ? { ...message, status: "READ" }
                  : message;
              });

              return [...updated].sort(
                (a, b) =>
                  new Date(a.createdAt).getTime() -
                  new Date(b.createdAt).getTime()
              );
            });

            publish("MESSAGE_STATUS_UPDATED", { message: updatedStatus });
          }
        }
      }
    };

    intervalId.current = setInterval(fetchMessages, 2000);

    return () => {
      if (intervalId.current) clearInterval(intervalId.current);
    };
  }, [getMessagesByDate, onChatPage, updateMessageStatus]);

  return {
    messages,
    loadOlderMessages,
    loading: result.loading,
    error: result.error,
  };
}

export default useChat;
