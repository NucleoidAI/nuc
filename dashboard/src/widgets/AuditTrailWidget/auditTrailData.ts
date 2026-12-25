export const CATEGORIES = [
  "Authentication",
  "Blueprint",
  "Knowledge",
  "Message",
  "Session",
  "Step",
  "Supervision",
  "Task",
];

export const ACTION_GROUPS = [
  {
    category: "Authentication",
    actions: [
      { value: "SUCCESSFUL_LOGIN", label: "Successful Login" },
      { value: "FAILED_LOGIN", label: "Failed Login" },
      { value: "USER_LOGOUT", label: "User Logout" },
      { value: "SESSION_EXPIRED", label: "Session Expired" },
    ],
  },
  {
    category: "Blueprint",
    actions: [
      { value: "BLUEPRINT_CREATED", label: "Blueprint Created" },
      {
        value: "BLUEPRINT_DESCRIPTION_GENERATED",
        label: "Blueprint Description Generated",
      },
    ],
  },
  {
    category: "Knowledge",
    actions: [
      { value: "KNOWLEDGE_CREATED", label: "Knowledge Created" },
      { value: "KNOWLEDGE_LOADED", label: "Knowledge Loaded" },
    ],
  },
  {
    category: "Message",
    actions: [
      {
        value: "TEAM_CHAT_USER_MESSAGE_SENT",
        label: "Team Chat User Message Sent",
      },
      {
        value: "TEAM_CHAT_ASSISTANT_MESSAGE_SENT",
        label: "Team Chat Assistant Message Sent",
      },
      { value: "MESSAGES_LOADED", label: "Messages Loaded" },
    ],
  },
  {
    category: "Session",
    actions: [
      { value: "SESSION_STARTED", label: "Session Started" },
      {
        value: "SESSION_USER_MESSAGE_SENT",
        label: "Session User Message Sent",
      },
      { value: "SESSION_AI_MESSAGE_SENT", label: "Session AI Message Sent" },
    ],
  },
  {
    category: "Step",
    actions: [
      { value: "STEP_ADDED", label: "Step Added" },
      { value: "STEP_COMPLETED", label: "Step Completed" },
    ],
  },
  {
    category: "Supervision",
    actions: [
      { value: "SUPERVISION_REQUESTED", label: "Supervision Requested" },
      { value: "SUPERVISION_ANSWERED", label: "Supervision Answered" },
    ],
  },
  {
    category: "Task",
    actions: [
      { value: "TASK_CREATED", label: "Task Created" },
      { value: "TASK_COMPLETED", label: "Task Completed" },
    ],
  },
];

export const ACTION_LABELS: Record<string, string> = Object.fromEntries(
  ACTION_GROUPS.flatMap((group) =>
    group.actions.map((item) => [item.value, item.label])
  )
);

export const ENVIRONMENTS = ["Default", "Land", "Local"];
