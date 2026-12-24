export type AuditDetail = {
  label: string;
  value: string | null;
};

export type AuditLog = {
  id: string;
  timestamp: string;
  actor: string | null;
  category: string;
  action: string;
  environment: string | null;
  details: AuditDetail[];
};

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
      "Successful Login",
      "Failed Login",
      "User Logout",
      "Session Expired",
    ],
  },
  {
    category: "Blueprint",
    actions: ["Blueprint Created", "Blueprint Description Generated"],
  },
  {
    category: "Knowledge",
    actions: ["Knowledge Created", "Knowledge Loaded"],
  },
  {
    category: "Message",
    actions: [
      "Team Chat User Message Sent",
      "Team Chat Assistant Message Sent",
      "Messages Loaded",
    ],
  },
  {
    category: "Session",
    actions: [
      "Session Started",
      "Session User Message Sent",
      "Session AI Message Sent",
    ],
  },
  {
    category: "Step",
    actions: ["Step Added", "Step Completed"],
  },
  {
    category: "Supervision",
    actions: ["Supervision Requested", "Supervision Answered"],
  },
  {
    category: "Task",
    actions: ["Task Created", "Task Completed"],
  },
];

export const ENVIRONMENTS = ["Default", "Land", "Local"];

export const SAMPLE_AUDIT_LOGS: AuditLog[] = [
  {
    id: "1",
    timestamp: "2026-12-18T10:58:41",
    actor: "System",
    category: "Task",
    action: "Task Completed",
    environment: "Land",
    details: [{ label: "Task ID", value: "task_7f3a2b" }],
  },
  {
    id: "2",
    timestamp: "2026-12-18T10:56:10",
    actor: "jane@company.com",
    category: "Supervision",
    action: "Supervision Answered",
    environment: "Land",
    details: [
      { label: "Supervision ID", value: "sup_4c91de" },
      { label: "Task ID", value: "task_7f3a2b" },
    ],
  },
  {
    id: "3",
    timestamp: "2026-12-18T10:52:37",
    actor: "System",
    category: "Supervision",
    action: "Supervision Requested",
    environment: "Land",
    details: [
      { label: "Supervision ID", value: "sup_4c91de" },
      { label: "Task ID", value: "task_7f3a2b" },
    ],
  },
  {
    id: "4",
    timestamp: "2026-12-17T16:49:05",
    actor: "System",
    category: "Step",
    action: "Step Completed",
    environment: "Land",
    details: [
      { label: "Step ID", value: "step_2b8e41" },
      { label: "Task ID", value: "task_7f3a2b" },
    ],
  },
  {
    id: "5",
    timestamp: "2026-12-17T16:47:22",
    actor: "System",
    category: "Step",
    action: "Step Added",
    environment: "Land",
    details: [
      { label: "Step ID", value: "step_2b8e41" },
      { label: "Task ID", value: "task_7f3a2b" },
    ],
  },
  {
    id: "6",
    timestamp: "2026-12-17T16:45:14",
    actor: "john@company.com",
    category: "Task",
    action: "Task Created",
    environment: "Land",
    details: [{ label: "Task ID", value: "task_7f3a2b" }],
  },
  {
    id: "7",
    timestamp: "2026-12-16T14:41:56",
    actor: "Order Management Agent",
    category: "Session",
    action: "Session AI Message Sent",
    environment: "Local",
    details: [
      { label: "Session ID", value: "ses_9d02f7" },
      { label: "Agent ID", value: "agt_51c3a0" },
    ],
  },
  {
    id: "8",
    timestamp: "2026-12-16T14:41:30",
    actor: "jane@company.com",
    category: "Session",
    action: "Session User Message Sent",
    environment: "Local",
    details: [
      { label: "Session ID", value: "ses_9d02f7" },
      { label: "Agent ID", value: "agt_51c3a0" },
    ],
  },
  {
    id: "9",
    timestamp: "2026-12-16T14:40:02",
    actor: "jane@company.com",
    category: "Session",
    action: "Session Started",
    environment: "Local",
    details: [
      { label: "Session ID", value: "ses_9d02f7" },
      { label: "Agent ID", value: "agt_51c3a0" },
    ],
  },
  {
    id: "10",
    timestamp: "2026-12-15T11:36:48",
    actor: "Order Management Agent",
    category: "Message",
    action: "Team Chat Assistant Message Sent",
    environment: "Default",
    details: [
      { label: "Message ID", value: "msg_e14b72" },
      { label: "Team ID", value: "team_0a6f93" },
    ],
  },
  {
    id: "11",
    timestamp: "2026-12-15T11:36:15",
    actor: "jane@company.com",
    category: "Message",
    action: "Team Chat User Message Sent",
    environment: "Default",
    details: [
      { label: "Message ID", value: "msg_c3d958" },
      { label: "Team ID", value: "team_0a6f93" },
    ],
  },
  {
    id: "12",
    timestamp: "2026-12-15T11:35:50",
    actor: "jane@company.com",
    category: "Message",
    action: "Messages Loaded",
    environment: "Default",
    details: [{ label: "Team ID", value: "team_0a6f93" }],
  },
  {
    id: "13",
    timestamp: "2026-12-12T09:32:09",
    actor: "System",
    category: "Knowledge",
    action: "Knowledge Loaded",
    environment: "Default",
    details: [
      { label: "Knowledge ID", value: "kn_6b27e0" },
      { label: "Agent ID", value: "agt_51c3a0" },
    ],
  },
  {
    id: "14",
    timestamp: "2026-12-12T09:30:24",
    actor: "jane@company.com",
    category: "Knowledge",
    action: "Knowledge Created",
    environment: "Default",
    details: [
      { label: "Knowledge ID", value: "kn_6b27e0" },
      { label: "Agent ID", value: "agt_51c3a0" },
    ],
  },
  {
    id: "15",
    timestamp: "2026-12-09T15:27:40",
    actor: "System",
    category: "Blueprint",
    action: "Blueprint Description Generated",
    environment: "Default",
    details: [{ label: "Blueprint ID", value: "bp_83f1c4" }],
  },
  {
    id: "16",
    timestamp: "2026-12-09T15:25:12",
    actor: "john@company.com",
    category: "Blueprint",
    action: "Blueprint Created",
    environment: "Default",
    details: [{ label: "Blueprint ID", value: "bp_83f1c4" }],
  },
  {
    id: "17",
    timestamp: "2026-12-03T08:20:08",
    actor: "jane@company.com",
    category: "Authentication",
    action: "Successful Login",
    environment: null,
    details: [{ label: "User ID", value: null }],
  },
  {
    id: "18",
    timestamp: "2026-12-03T08:18:31",
    actor: null,
    category: "Authentication",
    action: "Failed Login",
    environment: null,
    details: [{ label: "User ID", value: null }],
  },
  {
    id: "19",
    timestamp: "2026-11-28T17:55:00",
    actor: "john@company.com",
    category: "Authentication",
    action: "Session Expired",
    environment: null,
    details: [{ label: "User ID", value: "usr_2e7a19" }],
  },
  {
    id: "20",
    timestamp: "2026-11-28T17:42:17",
    actor: "john@company.com",
    category: "Authentication",
    action: "User Logout",
    environment: null,
    details: [{ label: "User ID", value: "usr_2e7a19" }],
  },
];
