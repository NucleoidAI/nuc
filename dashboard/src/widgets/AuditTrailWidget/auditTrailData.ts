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
