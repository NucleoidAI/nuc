import Agent from "../models/Agent";
import AgentKnowledge from "../models/AgentKnowledge";
import Knowledge from "../models/Knowledge";
import { NotFoundError } from "@canmingir/link-express/error";
import { Op } from "sequelize";
import { event } from "@canmingir/link-express/event/client";
import scrapper from "../actions/scrapper";

const LLM_EXCLUDED_TYPES = ["LOGIC", "BLUEPRINT"];

async function create({
  teamId,
  agentId,
  knowledge,
}: {
  teamId?: string;
  agentId?: string;
  knowledge: {
    type: "QA" | "URL" | "TEXT" | "TASK" | "DATA";
    url?: string;
    text?: string;
    question?: string;
    answer?: string;
    content?: string;
    taskId?: string;
    blueprintId?: string;
    organizationId?: string;
  };
}) {
  if (!teamId && !agentId) {
    throw new Error("INVALID_TEAM_OR_AGENT");
  }

  if (knowledge.type === "QA" && (!knowledge.question || !knowledge.answer)) {
    throw new Error("INVALID_QA_KNOWLEDGE");
  }

  if (knowledge.type === "URL" && !knowledge.url && knowledge.content) {
    throw new Error("INVALID_URL_KNOWLEDGE");
  }

  if (knowledge.type === "TEXT" && !knowledge.text) {
    throw new Error("INVALID_TEXT_KNOWLEDGE");
  }

  if (knowledge.type === "DATA") {
    if (!knowledge.text) {
      throw new Error("INVALID_DATA_KNOWLEDGE");
    }
    try {
      JSON.parse(knowledge.text);
    } catch {
      throw new Error("INVALID_DATA_KNOWLEDGE_JSON");
    }
  }

  if (knowledge.type === "URL" && knowledge.url) {
    knowledge.content = await scrapper.run({
      parameters: { url: knowledge.url },
    });
  }

  if (knowledge.type === "TASK" && !knowledge.taskId) {
    throw new Error("INVALID_TASK_KNOWLEDGE");
  }

  if (knowledge.type === "TASK") {
    const taskKnowledgeInstance = await Knowledge.findOne({
      where: {
        type: "TASK",
        taskId: knowledge.taskId,
      },
    });

    if (taskKnowledgeInstance) {
      return taskKnowledgeInstance.toJSON();
    }
  }

  const knowledgeInstance = await Knowledge.create(knowledge);
  try {
    await AgentKnowledge.create({
      knowledgeId: knowledgeInstance.id,
      agentId,
      teamId,
    });
  } catch (err: any) {
    if (err.name !== "SequelizeUniqueConstraintError") {
      throw err;
    }
  }

  const knowledgeJson = knowledgeInstance.toJSON();
  const knowledgeData = {
    ...knowledgeJson,
    agentId,
    teamId,
    url: knowledgeJson.url || null,
    text: knowledgeJson.text || null,
    content: knowledgeJson.content || null,
    taskId: knowledgeJson.taskId || null,
    blueprintId: knowledgeJson.blueprintId || null,
    organizationId: knowledgeJson.organizationId || null,
  };

  await event.publish("KNOWLEDGE", "CREATED", knowledgeData);

  return knowledgeInstance;
}

async function list({
  agentId,
  teamId,
  type,
  excludeTypes,
  page,
  limit,
}: {
  teamId?: string;
  agentId?: string;
  type?: string;
  excludeTypes?: string[];
  page?: number;
  limit?: number;
}) {
  const typeWhere = {} as {
    type?: string | { [Op.notIn]: string[] };
  };

  if (type) {
    typeWhere.type = type;
  } else if (excludeTypes?.length) {
    typeWhere.type = { [Op.notIn]: excludeTypes };
  }

  const knowledgeWhere: {
    agentId?: string;
    teamId?: string;
  }[] = [];

  if (agentId) {
    const agentInstance = await Agent.findByPk(agentId);

    if (!agentInstance) {
      throw new Error("INVALID_AGENT");
    }

    const teamId = agentInstance.toJSON().teamId;

    knowledgeWhere.push({ agentId });
    knowledgeWhere.push({ teamId });
  }

  if (teamId) {
    knowledgeWhere.push({ teamId });
  }

  const findOptions: {
    where: typeof typeWhere;
    include: {
      model: typeof AgentKnowledge;
      where: { [Op.or]: typeof knowledgeWhere };
    }[];
    limit?: number;
    offset?: number;
  } = {
    where: typeWhere,
    include: [
      {
        model: AgentKnowledge,
        where: {
          [Op.or]: knowledgeWhere,
        },
      },
    ],
  };

  const isPaginated = Boolean(page && limit);

  if (isPaginated) {
    findOptions.limit = limit;
    findOptions.offset = (page - 1) * limit;
  }

  const total = isPaginated
    ? await Knowledge.count({
        where: typeWhere,
        include: [
          {
            model: AgentKnowledge,
            where: {
              [Op.or]: knowledgeWhere,
            },
          },
        ],
      })
    : undefined;

  const knowledgeInstances = await Knowledge.findAll(findOptions);

  const knowledgesInstances = knowledgeInstances
    .map((knowledge) => knowledge.toJSON())
    .map(({ AgentKnowledge, ...knowledgeData }) => ({
      ...knowledgeData,
      agentId: AgentKnowledge.agentId ? AgentKnowledge.agentId : null,
      teamId: AgentKnowledge.teamId ? AgentKnowledge.teamId : null,
      blueprintId: knowledgeData.blueprintId || null,
      organizationId: knowledgeData.organizationId || null,
    }));

  // await event.publish("KNOWLEDGES_LOADED", knowledgesInstances);

  if (isPaginated) {
    return { items: knowledgesInstances, total, page, limit };
  }

  return knowledgesInstances;
}

async function listForLLM({
  agentId,
  teamId,
}: {
  agentId?: string;
  teamId?: string;
}) {
  return list({ agentId, teamId, excludeTypes: LLM_EXCLUDED_TYPES });
}

async function get({
  knowledgeId,
  includeAgent = false,
}: {
  knowledgeId: string;
  includeAgent?: boolean;
}) {
  const includeOptions: {
    model: typeof AgentKnowledge;
    attributes: string[];
    include: {
      model: typeof Agent;
      attributes: string[];
    }[];
  }[] = [];

  if (includeAgent) {
    includeOptions.push({
      model: AgentKnowledge,
      attributes: ["teamId", "agentId"],
      include: [
        {
          model: Agent,
          attributes: ["id", "teamId"],
        },
      ],
    });
  }

  const knowledgeItem = await Knowledge.findByPk(knowledgeId, {
    include: includeOptions,
  });

  if (!knowledgeItem) {
    throw new NotFoundError();
  }

  return knowledgeItem.toJSON();
}

export default { create, list, listForLLM, get };
