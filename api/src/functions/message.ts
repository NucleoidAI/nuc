import Agent from "../models/Agent";
import AgentKnowledge from "../models/AgentKnowledge";
import Knowledge from "../models/Knowledge";
import { Op } from "sequelize";
import Supervising from "../models/Supervising";
import Task from "../models/Task";
import TeamMessage from "../models/TeamMessage";
import { event } from "@canmingir/link-express/event/client";
import { paginate } from "@canmingir/link-express/pagination";

async function create({
  role,
  agentId,
  content,
  userId,
  command,
  knowledgeId,
  teamId,
  replyTo,
}: {
  role: string;
  agentId?: string;
  content?: string;
  userId?: string;
  command?: string;
  knowledgeId?: string;
  teamId: string;
  replyTo?: string;
}) {
  const messageInstance = await TeamMessage.create({
    role,
    agentId,
    content,
    userId,
    command,
    knowledgeId,
    teamId,
    replyTo,
  });

  if (role === "USER") {
    await event.publish("MESSAGE_USER_MESSAGED", messageInstance.toJSON());
  }

  if (role === "ASSISTANT") {
    await event.publish("MESSAGE_ASSISTANT_MESSAGED", messageInstance.toJSON());
  }

  return messageInstance.toJSON();
}

async function listMessages({
  teamId,
  offset,
  limit = 50,
}: {
  teamId: string;
  offset?: string;
  limit?: number;
}) {
  const where = {
    teamId,
  } as {
    teamId: string;
    createdAt?: {
      [Op.gt]: Date;
    };
  };

  if (offset) {
    const date = new Date(offset);

    where.createdAt = {
      [Op.gt]: date,
    };
  }

  const messageInstances = await TeamMessage.findAll({
    where,
    order: [["createdAt", "ASC"]],
    limit,
  });

  return messageInstances.map((messageInstance) => messageInstance.toJSON());
}

async function list({
  teamId,
  offset,
  page,
  limit,
}: {
  teamId: string;
  offset?: string;
  page?: number;
  limit?: number;
}) {
  const where = {
    teamId,
  } as {
    teamId: string;
    createdAt?: {
      [Op.gt]: Date;
    };
  };

  if (offset) {
    const date = new Date(offset);

    where.createdAt = {
      [Op.gt]: date,
    };
  }

  const direction = offset ? "ASC" : "DESC";
  const {
    items: messages,
    total,
    ...pagination
  } = await paginate(
    TeamMessage,
    {
      where,
      order: [
        ["createdAt", direction],
        ["id", direction],
      ],
    },
    { page: page || 1, limit: limit || 50 },
  );

  if (!offset) {
    messages.reverse();
  }

  // Other timeline items start where the message page starts, so a knowledge
  // item never arrives without the newer message referring to it.
  const hasOlder = !offset && pagination.page * pagination.limit < total;
  const rangeWhere = hasOlder
    ? { createdAt: { [Op.gte]: messages[0].createdAt } }
    : {};

  const supervisingPromise = Supervising.findAll({
    where: rangeWhere,
    include: [
      {
        model: Agent,
        where: { teamId },
        attributes: [],
      },
    ],
  });

  const taskPromise = Task.findAll({
    where: rangeWhere,
    include: [
      {
        model: Agent,
        attributes: [],
        where: { teamId },
        required: true,
      },
    ],
  });

  const knowledgePromise = Knowledge.findAll({
    where: rangeWhere,
    include: [
      {
        model: AgentKnowledge,
        where: { teamId },
      },
    ],
  });

  const [supervisings, tasks, knowledges] = await Promise.all([
    supervisingPromise,
    taskPromise,
    knowledgePromise,
  ]);

  const result = [
    ...messages.map((message) => {
      const messageJson = message.toJSON();
      return {
        ...messageJson,
        createdAt: messageJson.createdAt.toISOString(),
      };
    }),
    ...supervisings.map((supervising) => {
      const supervisingJson = supervising.toJSON();
      return {
        mode: "SUPERVISING",
        role: "SYSTEM",
        ...supervisingJson,
        createdAt: supervisingJson.createdAt.toISOString(),
      };
    }),
    ...tasks.map((task) => {
      const taskJson = task.toJSON();
      return {
        mode: "TASK",
        role: "SYSTEM",
        ...taskJson,
        createdAt: taskJson.createdAt.toISOString(),
      };
    }),
    ...knowledges.map((knowledge) => {
      const knowledgeJson = knowledge.toJSON();
      return {
        mode: "KNOWLEDGE",
        role: "SYSTEM",
        ...knowledgeJson,
        createdAt: knowledgeJson.createdAt.toISOString(),
      };
    }),
  ];

  await event.publish("MESSAGES_LOADED", result);

  if (page && limit) {
    return { items: result, total, page, limit };
  }

  return result;
}

export default { create, list, listMessages };
