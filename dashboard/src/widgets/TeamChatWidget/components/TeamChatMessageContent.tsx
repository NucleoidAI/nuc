import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import { IconButton } from "@mui/material";
import { ReactEditor } from "slate-react";
import SystemMessage from "../../SystemMessage/SystemMessage";
import TeamChatMessageItem from "./TeamChatMessageItem";
import { Types } from "../../../components/ChatInput/chat.config";

import { Label, Scrollbar } from "@canmingir/link/platform/components";
import { memo, useEffect, useLayoutEffect, useRef } from "react";

const TeamChatMessageContent = memo(function ChatMessageList({
  user,
  messages,
  replied,
  editor,
  selectedMessage,
  isReplying,
  setIsReplying,
  onLoadOlder,
}: {
  user: { id: string; name: string; role: string };
  messages: Array<{
    id: string;
    role: string;
    content: string;
    agentId: string;
    knowledgeId: string;
    createdAt: string;
    userId: string;
    command: string;
    mode?: string;
  }>;
  replied: React.MutableRefObject<boolean>;
  editor: ReactEditor;
  selectedMessage: React.MutableRefObject<{
    id: string;
    role: string;
    content: string;
    agentId: string;
    knowledgeId: string;
    createdAt: string;
    userId: string;
    command: string;
    mode?: string;
  } | null>;
  isReplying: boolean;
  setIsReplying: React.Dispatch<React.SetStateAction<boolean>>;
  onLoadOlder: () => void;
}) {
  const messagesEndRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const handleClick = (message) => {
    setIsReplying(true);
    selectedMessage.current = message;
    scrollMessagesToBottom();
    ReactEditor.focus(editor);
  };

  const scrollAnchorRef = useRef(null);
  const isBrowsingHistoryRef = useRef(false);
  const firstId = messages[0]?.id;
  const lastId = messages[messages.length - 1]?.id;

  useEffect(() => {
    isBrowsingHistoryRef.current = false;
    scrollMessagesToBottom();
  }, [lastId]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const anchor = scrollAnchorRef.current;
    if (!container || !anchor || anchor.firstId === firstId) return;

    container.scrollTop += container.scrollHeight - anchor.height;
    scrollAnchorRef.current = null;
  }, [firstId]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let previousTop = container.scrollTop;

    const loadOlder = () => {
      isBrowsingHistoryRef.current = true;
      scrollAnchorRef.current = { height: container.scrollHeight, firstId };
      onLoadOlder();
    };

    const handleScroll = () => {
      const top = container.scrollTop;
      if (top < previousTop && top < 100) loadOlder();
      previousTop = top;
    };

    const handleWheel = (event) => {
      if (event.deltaY < 0 && container.scrollTop === 0) loadOlder();
    };

    container.addEventListener("scroll", handleScroll);
    container.addEventListener("wheel", handleWheel);

    return () => {
      container.removeEventListener("scroll", handleScroll);
      container.removeEventListener("wheel", handleWheel);
    };
  }, [firstId, onLoadOlder]);

  const scrollMessagesToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 100);
  };

  const Colors = Types.reduce(
    (colors, type) => {
      colors[type.name] = type.replyColor;
      return colors;
    },
    { default: "rgba(69, 79, 91, .5)" }
  );

  const titles = selectedMessage.current?.mode || selectedMessage.current?.role;

  const renderMessages = (message) => {
    if (!message) return null;

    switch (message.role) {
      case "SYSTEM": {
        const type = message.mode;
        const isChatKnowledge =
          type === "KNOWLEDGE" &&
          messages.some((item) => item.knowledgeId === message.id);
        if (type !== "SUPERVISING" && !isChatKnowledge) return null;
        return (
          <SystemMessage
            key={message.id}
            id={message.id}
            type={type}
            message={message}
            loading={false}
            handleClick={() => handleClick(message)}
            onLoaded={() => {
              if (!isBrowsingHistoryRef.current) scrollMessagesToBottom();
            }}
          />
        );
      }
      case "ASSISTANT":
        return (
          <TeamChatMessageItem
            key={message.id}
            content={message.content}
            message={message}
            handleClick={() => handleClick(message)}
            isAI={message.role === "ASSISTANT"}
            user={user}
            replied={""}
          />
        );
      case "USER":
        if (message.command) return null;
        return (
          <TeamChatMessageItem
            key={message.id}
            replied={replied}
            message={message}
            messages={messages}
            handleClick={() => handleClick(message)}
            content={message.content}
            isAI={message.role === "ASSISTANT"}
            user={user}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Scrollbar ref={scrollContainerRef} sx={{ px: 3, py: 5, height: 1 }}>
        <Box>
          {messages.map((message) => renderMessages(message))}
          <Box ref={messagesEndRef} sx={{ height: 1 }} />
        </Box>
      </Scrollbar>
      {isReplying && (
        <>
          <Label
            sx={{
              display: "flex",
              justifyContent: "space-between",
              padding: "10px 20px",
              fontSize: "14px",
              borderRadius: "5px",
              backgroundColor:
                Colors[selectedMessage.current?.mode] || Colors.default,
              color: "grey",
            }}
          >
            <span>Replying to {titles}</span>
            <IconButton onClick={() => setIsReplying(false)} size="small">
              <CloseIcon />
            </IconButton>
          </Label>
        </>
      )}
    </>
  );
});

export default TeamChatMessageContent;
