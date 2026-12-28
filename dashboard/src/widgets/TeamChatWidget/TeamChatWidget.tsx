import Card from "@mui/material/Card";
import ChatInput from "../ChatInput/ChatInput.js";
import { Commands } from "../../components/ChatInput/chat.config.js";
import Container from "@mui/material/Container";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TeamChatHeaderDetail from "./components/TeamChatHeaderDetail.js";
import TeamChatMessageContent from "./components/TeamChatMessageContent.js";
import TeamChatNav from "./components/TeamChatNav.js";
import TeamChatNavItemSkeleton from "../../components/Skeletons/TeamChatNavItemSkeleton.js";
import { createEditor } from "slate";
import useAgents from "../../hooks/useAgents.js";
import useChat from "../../hooks/useChat.js";
import { useMediaQuery } from "@mui/material";
import useMessage from "../../hooks/useMessage.js";
import { useSocket } from "../../hooks/useSocket.js";
import useSupervisings from "../../hooks/useSupervisings.js";
import useTeam from "../../hooks/useTeams.js";
import { useTheme } from "@mui/material/styles";
import useUser from "../../hooks/useUser.js";
import { withHistory } from "slate-history";
import { withReact } from "slate-react";

import React, { memo, useCallback, useMemo, useRef, useState } from "react";

const TeamChatWidget = memo(function ChatWidget({
  projectId,
}: {
  projectId: string;
}) {
  const socket = useSocket();

  const { getTeamById } = useTeam();

  const { team, loading: teamLoading } = getTeamById(projectId);
  const { getTeamAgents } = useAgents();

  const { agents, loading } = getTeamAgents();

  const { updateSupervising } = useSupervisings();

  const { messages: rawMessages, loading: messagesLoading } = useChat();

  const messages = useMemo(() => {
    return rawMessages.map((message) => ({
      ...message,
      role: message.role || "",
      content: message.content || "",
      agentId: message.agentId || "",
      knowledgeId: message.knowledgeId || "",
      createdAt: message.createdAt || "",
      userId: message.userId || "",
      command: message.command || "",
      status: message.status || "",
      id: message.id || "",
    }));
  }, [rawMessages]);

  const { createMessage } = useMessage();

  const { user } = useUser();

  const editor = useMemo(
    () => withMentions(withInlines(withHistory(withReact(createEditor())))),
    []
  );

  const [isReplying, setIsReplying] = useState(false);
  const replied = useRef(false);
  const selectedMessage = useRef(null);

  const [collapsed, setCollapsed] = useState(true);
  const [inputDisabled, setInputDisabled] = useState(false);

  const sendMessage = useCallback(
    (message) => {
      if (inputDisabled) return;
      setInputDisabled(true);
      let promise;
      const { command } = message;
      if (command) {
        const name = command.get("NAME");
        const content = [
          name,
          command.get("URL"),
          command.get("TEXT"),
          command.get("QA"),
          command.get("ANSWER"),
        ]
          .filter(Boolean)
          .join(" ");

        promise = Commands.find((command) => command.name === name)
          .action(command)
          .then((knowledge) =>
            createMessage({
              role: "SYSTEM",
              userId: user.id.toString(),
              content: content.slice(0, 1000),
              command: name,
              knowledgeId: knowledge.id,
            })
          );

        socket?.emit("command_sent", {
          teamId: projectId,
          agentName: command.get("AGENT").name,
          command: command.get("NAME"),
          createdAt: new Date(),
          from: "nuc",
        });
      } else if (selectedMessage.current) {
        if (selectedMessage.current?.mode === "SUPERVISING") {
          promise = updateSupervising(selectedMessage.current.id, message);
        } else {
          const messageArray = {
            role: "USER",
            userId: user.id.toString(),
            content: message,
            replyTo: selectedMessage.current.id,
          };

          promise = createMessage(messageArray).then(() => {
            setIsReplying(false);
            selectedMessage.current = null;
          });
        }
      } else {
        const messageArray = {
          role: "USER",
          userId: user.id.toString(),
          content: message,
        };

        promise = createMessage(messageArray);
      }

      Promise.resolve(promise)
        .catch(() => {
          setTimeout(() => {
            setInputDisabled(false);
          }, 1500);
        })
        .finally(() => {
          setInputDisabled(false);
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, selectedMessage, inputDisabled]
  );

  const theme = useTheme();
  const mdDown = useMediaQuery(theme.breakpoints.down("md"));
  const details = !!messages;

  const renderHead = (
    <Stack
      direction="row"
      alignItems="center"
      flexShrink={0}
      sx={{ pr: 1, pl: 2.5, py: 1, height: mdDown ? 45 : 72 }}
    >
      {teamLoading ? (
        <Skeleton variant="text" width={150} height={32} />
      ) : (
        details && <TeamChatHeaderDetail mdDown={mdDown} title={team?.name} />
      )}
    </Stack>
  );

  //TODO: Add the following to the renderNav below: show members instead of contacts

  const renderMessages = useMemo(
    () => {
      return (
        <Stack sx={{ width: 1, height: 1, overflow: "hidden" }}>
          {messagesLoading ? (
            <Stack sx={{ p: 2, gap: 1.5, flex: 1, overflow: "hidden" }}>
              {[...Array(5)].map((_, i) => (
                <Skeleton
                  key={i}
                  variant="rounded"
                  height={52}
                  sx={{ borderRadius: 1, width: i % 2 === 0 ? "60%" : "80%" }}
                />
              ))}
            </Stack>
          ) : (
            <TeamChatMessageContent
              replied={replied}
              user={user}
              editor={editor}
              messages={messages}
              isReplying={isReplying}
              setIsReplying={setIsReplying}
              selectedMessage={selectedMessage}
            />
          )}
          <ChatInput
            createMessage={createMessage}
            userId={user?.id}
            replied={replied}
            selectedMessage={selectedMessage}
            editor={editor}
            disabled={inputDisabled}
            onSendMessage={sendMessage}
          />
        </Stack>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      messages,
      messagesLoading,
      replied,
      isReplying,
      selectedMessage,
      sendMessage,
    ]
  );
  return (
    <Container
      maxWidth={false}
      sx={{
        width: "calc(100vw - 88px)",
        padding: "0!important",
        [theme.breakpoints.down("lg")]: {
          width: "100vw",
        },
      }}
    >
      <Stack
        component={Card}
        display={{ xs: "grid", md: "flex" }}
        direction={{ md: "row" }}
        sx={{
          height: "100vh",
          margin: "0",
          borderRadius: 0,
          gridTemplateColumns: "minmax(0, 1fr)",
        }}
      >
        {loading ? (
          <Stack
            sx={{
              minWidth: 240,
              borderRight: "1px solid",
              borderColor: "divider",
            }}
          >
            {[0, 1, 2].map((i) => (
              <TeamChatNavItemSkeleton key={i} sx={{ mt: 2 }} />
            ))}
          </Stack>
        ) : (
          <TeamChatNav
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            agents={agents}
            loading={loading}
          />
        )}

        <Stack
          sx={{
            width: 1,
            height: 1,
            overflow: "hidden",
          }}
        >
          {renderHead}

          <Stack
            direction="row"
            sx={{
              width: 1,
              height: 1,
              overflow: "hidden",
              borderTop: (theme) => `solid 1px ${theme.palette.divider}`,
            }}
          >
            {renderMessages}
          </Stack>
        </Stack>
      </Stack>
    </Container>
  );
});

export default TeamChatWidget;

const withInlines = (editor) => {
  const { insertData, insertText, isInline, isElementReadOnly, isSelectable } =
    editor;

  editor.isInline = (element) =>
    ["commandText", "input", "optional"].includes(element.type) ||
    isInline(element);

  editor.isElementReadOnly = (element) =>
    element.type === "input" ||
    element.type === "commandText" ||
    element.type === "optional" ||
    isElementReadOnly(element);

  editor.isSelectable = (element) =>
    element.type !== "input" ||
    element.type !== "optional" ||
    (element.type !== "commandText" && isSelectable(element));

  editor.insertText = (text) => {
    insertText(text);
  };

  editor.insertData = (data) => {
    insertData(data);
  };

  return editor;
};

const withMentions = (editor) => {
  const { isInline, isVoid, markableVoid } = editor;
  editor.isInline = (element) => {
    return element.type === "mention" ? true : isInline(element);
  };
  editor.isVoid = (element) => {
    return element.type === "mention" ? true : isVoid(element);
  };
  editor.markableVoid = (element) => {
    return element.type === "mention" || markableVoid(element);
  };
  return editor;
};
