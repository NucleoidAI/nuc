import { Op, col, fn, where as sqlWhere } from "sequelize";
import { pinMockOutputOf, pinOutputModeOf } from "../lib/blueprintNodes";

import Agent from "../models/Agent";
import Blueprint from "../models/Blueprint";
import LLMLog from "../models/LLMLog";
import Step from "../models/Step";
import Supervising from "../models/Supervising";
import Task from "../models/Task";
import { event } from "@canmingir/link-express/event/client";
import llmLog from "./llmLog";
import { paginate } from "@canmingir/link-express/pagination";

async function create({
  agentId,
  description,
  blueprintId,
  sessionId,
  inheritedSteps,
  variables,
  request,
  debug = false,
}: {
  agentId: string;
  description: string;
  blueprintId?: string;
  sessionId?: string;
  inheritedSteps?: object[];
  variables?: Record<string, unknown>;
  request?: {
    nodeId: string;
    body: Record<string, unknown>;
    comment?: string;
  };
  debug?: boolean;
}) {
  const task = await Task.create({
    agentId,
    description,
    status: "IN_PROGRESS",
    blueprintId,
    sessionId,
    inheritedSteps: inheritedSteps?.length ? inheritedSteps : null,
    variables: variables && Object.keys(variables).length ? variables : null,
    debug,
  });

  if (request) {
    await Step.create({
      taskId: task.id,
      action: "PLATFORM:api_request",
      parameters: request.body,
      result: JSON.stringify(request.body),
      comment: request.comment ?? "Received API request.",
      status: "COMPLETED",
      nodeId: request.nodeId,
    });
  }

  await event.publish("TASK_CREATED", {
    taskId: task.id,
    agentId,
    description,
    blueprintId,
    sessionId,
    debug,
  });

  return task;
}

async function update({
  taskId,
  result,
  comment,
  status,
}: {
  taskId: string;
  result?: string;
  comment?: string;
  status: "COMPLETED" | "FAILED";
}) {
  await Task.update({ result, comment, status }, { where: { id: taskId } });

  if (status === "COMPLETED") {
    await event.publish("TASK_COMPLETED", { taskId, result, comment });
  } else {
    await event.publish("TASK_FAILED", { taskId, comment });
  }
}

const waiters = new Map<string, Set<() => void>>();

let listening: Promise<unknown> | undefined;

async function waitFor({
  taskId,
  timeoutMs,
}: {
  taskId: string;
  timeoutMs: number;
}) {
  listening ??= Promise.all(
    ["TASK_COMPLETED", "TASK_FAILED"].map((type) =>
      event.subscribe<{ taskId: string }>(type, ({ taskId }) => {
        waiters.get(taskId)?.forEach((notify) => notify());
      }),
    ),
  ).catch((error) => {
    listening = undefined;
    throw error;
  });

  await listening;

  let notify!: () => void;
  const settled = new Promise<void>((resolve) => (notify = resolve));
  const timer = setTimeout(notify, timeoutMs);

  const taskWaiters = waiters.get(taskId) ?? new Set<() => void>();
  taskWaiters.add(notify);
  waiters.set(taskId, taskWaiters);

  try {
    const task = await Task.findByPk(taskId);
    if (task && task.status !== "IN_PROGRESS") return task.toJSON();

    await settled;

    const settledTask = await Task.findByPk(taskId);
    return settledTask && settledTask.status !== "IN_PROGRESS"
      ? settledTask.toJSON()
      : null;
  } finally {
    clearTimeout(timer);
    taskWaiters.delete(notify);
    if (!taskWaiters.size) waiters.delete(taskId);
  }
}

async function get({ taskId }: { taskId: string }) {
  const taskInstance = await Task.findOne({ where: { id: taskId } });
  if (!taskInstance) throw new Error(`Task not found: ${taskId}`);
  return taskInstance.toJSON();
}

async function count({
  blueprintId,
  debug = false,
}: {
  blueprintId: string;
  debug?: boolean;
}) {
  return Task.count({ where: { blueprintId, debug } });
}

async function list({
  teamId,
  agentId,
  status,
  sessionId,
  includeSteps,
  from,
  to,
}: {
  teamId: string;
  agentId?: string;
  status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  sessionId?: string;
  includeSteps?: boolean;
  from?: string;
  to?: string;
}) {
  const where: {
    agentId?: string;
    status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
    sessionId?: string;
    createdAt?: { [Op.between]: [string, string] };
  } = {};

  if (agentId) {
    where.agentId = agentId;
  }

  if (status) {
    where.status = status;
  }

  if (sessionId) {
    where.sessionId = sessionId;
  }

  if (from && to) {
    where.createdAt = { [Op.between]: [from, to] };
  }

  const taskInstances = await Task.findAll({
    include: [
      {
        model: Agent,
        attributes: [],
        where: { teamId },
        required: true,
      },
      ...(includeSteps
        ? [
            {
              model: Step,
              as: "steps",
            },
          ]
        : []),
    ],
    where,
    ...(includeSteps && {
      order: [[{ model: Step, as: "steps" }, "createdAt", "ASC"]],
    }),
  });

  return taskInstances.map((task) => task.toJSON());
}

async function listWithAgents({
  teamId,
  agentId,
  status,
  effectiveStatus,
  from,
  to,
  page,
  limit,
}: {
  teamId: string;
  agentId?: string;
  status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  effectiveStatus?: "IN_PROGRESS" | "COMPLETED" | "FAILED" | "AWAITING";
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  const where: {
    id?: { [Op.in]: string[] } | { [Op.notIn]: string[] };
    agentId?: string;
    status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
    createdAt?: { [Op.between]: [string, string] };
  } = {};

  if (agentId) {
    where.agentId = agentId;
  }

  if (status) {
    where.status = status;
  }

  if (effectiveStatus === "AWAITING" || effectiveStatus === "IN_PROGRESS") {
    const openSupervisings = await Supervising.findAll({
      where: {
        status: "IN_PROGRESS",
        ...(agentId ? { agentId } : {}),
      },
      include: [
        {
          model: Agent,
          attributes: [],
          where: { teamId },
          required: true,
        },
      ],
      attributes: ["taskId"],
    });
    const supervisedTaskIds = openSupervisings
      .map((supervising) => supervising.taskId)
      .filter(Boolean);

    where.status = "IN_PROGRESS";
    where.id =
      effectiveStatus === "AWAITING"
        ? { [Op.in]: supervisedTaskIds }
        : { [Op.notIn]: supervisedTaskIds };
  } else if (effectiveStatus) {
    where.status = effectiveStatus;
  }

  if (from && to) {
    where.createdAt = { [Op.between]: [from, to] };
  }

  const findOptions = {
    attributes: ["id", "description", "status", "comment", "createdAt"],
    include: [
      {
        model: Agent,
        attributes: ["id", "name"],
        where: { teamId },
        required: true,
      },
    ],
    where,
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ] as [string, "DESC"][],
  };

  const isPaginated = Boolean(page && limit);

  const { items: taskInstances, total } = isPaginated
    ? await paginate(Task, findOptions, { page, limit })
    : { items: await Task.findAll(findOptions), total: undefined };

  const taskIds = taskInstances.map((task) => task.id);

  const usageRows = taskIds.length
    ? await LLMLog.findAll({
        attributes: [
          "taskId",
          [fn("SUM", col("duration_ms")), "durationMs"],
          [fn("SUM", col("input_tokens")), "inputTokens"],
          [fn("SUM", col("output_tokens")), "outputTokens"],
          [fn("SUM", col("total_tokens")), "totalTokens"],
        ],
        where: { taskId: { [Op.in]: taskIds } },
        group: ["task_id"],
        raw: true,
      })
    : [];

  const usageByTask = new Map(
    (
      usageRows as unknown as Array<{
        taskId: string;
        durationMs: number | null;
        inputTokens: number | null;
        outputTokens: number | null;
        totalTokens: number | null;
      }>
    ).map((row) => [row.taskId, row]),
  );

  const awaitingSupervisings = taskIds.length
    ? await Supervising.findAll({
        where: { status: "IN_PROGRESS", taskId: { [Op.in]: taskIds } },
        attributes: ["taskId"],
      })
    : [];

  const awaitingTaskIds = new Set(
    awaitingSupervisings.map((supervising) => supervising.taskId),
  );

  const tasks = taskInstances.map((task) => {
    const usage = usageByTask.get(task.id);
    return {
      ...task.toJSON(),
      effectiveStatus:
        task.status === "IN_PROGRESS" && awaitingTaskIds.has(task.id)
          ? "AWAITING"
          : task.status,
      durationMs: Number(usage?.durationMs ?? 0),
      inputTokens: Number(usage?.inputTokens ?? 0),
      outputTokens: Number(usage?.outputTokens ?? 0),
      totalTokens: Number(usage?.totalTokens ?? 0),
    };
  });

  if (isPaginated) {
    return { items: tasks, total, page, limit };
  }

  return tasks;
}

async function listWithEffectiveStatus({
  teamId,
  agentId,
  status,
  search,
  from,
  to,
  page,
  limit,
}: {
  teamId: string;
  agentId?: string;
  status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  const where: {
    agentId?: string;
    status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
    createdAt?: { [Op.between]: [string, string] };
    [Op.and]?: ReturnType<typeof sqlWhere>[];
  } = {};

  if (agentId) {
    where.agentId = agentId;
  }

  if (status) {
    where.status = status;
  }

  if (search) {
    const description = fn("LOWER", col("Task.description"));

    where[Op.and] = [
      sqlWhere(fn("REPLACE", description, fn("LOWER", search), ""), {
        [Op.ne]: description,
      }),
    ];
  }

  if (from && to) {
    where.createdAt = { [Op.between]: [from, to] };
  }

  const findOptions = {
    include: [
      {
        model: Agent,
        attributes: [] as string[],
        where: { teamId },
        required: true,
      },
    ],
    where,
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ] as [string, "DESC"][],
  };

  const isPaginated = Boolean(page && limit);

  const { items: taskInstances, total } = isPaginated
    ? await paginate(Task, findOptions, { page, limit })
    : { items: await Task.findAll(findOptions), total: undefined };

  const tasks = taskInstances.map((task) => task.toJSON());
  const taskIds = tasks.map((task) => task.id);

  const [awaitingSupervisings, pinnedSteps] = taskIds.length
    ? await Promise.all([
        Supervising.findAll({
          where: { status: "IN_PROGRESS", taskId: { [Op.in]: taskIds } },
          attributes: ["taskId"],
        }),
        Step.findAll({
          where: { status: "PINNED", taskId: { [Op.in]: taskIds } },
          attributes: ["taskId"],
        }),
      ])
    : [[], []];

  const awaitingTaskIds = new Set(
    awaitingSupervisings.map((supervising) => supervising.taskId),
  );
  const pinnedTaskIds = new Set(pinnedSteps.map((step) => step.taskId));

  const items = tasks.map((task) => ({
    ...task,
    effectiveStatus:
      task.status !== "IN_PROGRESS"
        ? task.status
        : pinnedTaskIds.has(task.id)
        ? "PINNED"
        : awaitingTaskIds.has(task.id)
        ? "AWAITING"
        : task.status,
  }));

  if (isPaginated) {
    return { items, total, page, limit };
  }

  return items;
}

async function addStep({
  taskId,
  action,
  parameters,
  comment,
  knowledgeScore,
  resultScore,
  nodeId,
}: {
  taskId: string;
  action: string;
  parameters: object;
  comment: string;
  knowledgeScore?: number;
  resultScore?: number;
  nodeId?: string | null;
}) {
  const step = await Step.create({
    taskId,
    action,
    parameters,
    comment,
    knowledgeScore: knowledgeScore ?? null,
    nodeId: nodeId ?? null,
  });

  await event.publish("STEP_ADDED", {
    stepId: step.id,
    taskId,
    action,
    parameters,
    comment,
    resultScore,
  });

  return step.toJSON();
}

async function addPinnedStep({
  taskId,
  action,
  parameters,
  comment,
  nodeId,
}: {
  taskId: string;
  action: string;
  parameters: object;
  comment: string;
  nodeId: string;
}) {
  const step = await Step.create({
    taskId,
    action,
    parameters,
    comment,
    status: "PINNED",
    knowledgeScore: null,
    nodeId,
  });

  return step.toJSON();
}

async function resumePinnedStep({
  taskId,
  stepId,
}: {
  taskId: string;
  stepId: string;
}) {
  const step = await Step.findOne({ where: { id: stepId, taskId } });

  if (!step || step.status !== "PINNED") {
    throw new Error(`Pinned step not found: ${stepId}`);
  }

  const task = await Task.findOne({ where: { id: taskId } });
  const blueprint = task?.blueprintId
    ? await Blueprint.findByPk(task.blueprintId)
    : null;
  const node = blueprint?.nodes?.find(
    (n: { id: string }) => n.id === step.nodeId,
  );

  if (pinOutputModeOf(node) === "MOCK") {
    const mockOutput = pinMockOutputOf(node) ?? "";
    const comment = "Resumed: using mock output.";

    const [updated] = await Step.update(
      { status: "COMPLETED", result: mockOutput, comment },
      { where: { id: stepId, status: "PINNED" } },
    );

    if (updated === 0) {
      throw new Error(`Pinned step not found: ${stepId}`);
    }

    await event.publish("STEP_COMPLETED", {
      taskId,
      stepId,
      action: step.action,
      parameters: step.parameters,
      result: mockOutput,
    });

    return {
      ...step.toJSON(),
      status: "COMPLETED",
      result: mockOutput,
      comment,
    };
  }

  if (pinOutputModeOf(node) === "STORED" && blueprint?.id && step.nodeId) {
    const stored = await lastOutputByNode({
      blueprintId: blueprint.id,
      nodeId: step.nodeId,
    });

    if (stored) {
      const comment = "Resumed: using stored output.";

      const [updated] = await Step.update(
        { status: "COMPLETED", result: stored.result, comment },
        { where: { id: stepId, status: "PINNED" } },
      );

      if (updated === 0) {
        throw new Error(`Pinned step not found: ${stepId}`);
      }

      await event.publish("STEP_COMPLETED", {
        taskId,
        stepId,
        action: step.action,
        parameters: step.parameters,
        result: stored.result,
      });

      return {
        ...step.toJSON(),
        status: "COMPLETED",
        result: stored.result,
        comment,
      };
    }

    throw new Error(
      `No stored output available for node: ${step.nodeId}. Select Default to run the real action.`,
    );
  }

  const comment = "Resumed: dispatching the real request.";

  const [updated] = await Step.update(
    { status: "IN_PROGRESS", comment },
    { where: { id: stepId, status: "PINNED" } },
  );

  if (updated === 0) {
    throw new Error(`Pinned step not found: ${stepId}`);
  }

  await event.publish("STEP_ADDED", {
    stepId: step.id,
    taskId,
    action: step.action,
    parameters: step.parameters,
    comment,
  });

  return { ...step.toJSON(), status: "IN_PROGRESS", comment };
}

async function getStep({ stepId }: { stepId: string }) {
  const step = await Step.findOne({ where: { id: stepId } });
  if (!step) throw new Error(`Step not found: ${stepId}`);
  return step.toJSON();
}

async function updateStep({
  stepId,
  result,
  status,
}: {
  stepId: string;
  result: string;
  status:
    | "IN_PROGRESS"
    | "SUPERVISED_NEEDED"
    | "COMPLETED"
    | "FAILED"
    | "WAITING_FOR_USER"
    | "WAITING_FOR_APPROVAL";
}) {
  const { taskId, action, parameters } = await Step.findOne({
    where: { id: stepId },
  });
  const step = await Step.update(
    {
      result,
      status,
    },
    { where: { id: stepId } },
  );

  if (status !== "IN_PROGRESS") {
    await event.publish(`STEP_${status}`, {
      taskId,
      stepId,
      action,
      parameters,
      result,
    });
  }

  return step;
}

async function updateStepComment({
  taskId,
  stepId,
  comment,
}: {
  taskId: string;
  stepId: string;
  comment: string | null;
}) {
  await Step.update({ comment }, { where: { id: stepId, taskId } });
}

async function listSteps({ taskId }: { taskId: string }) {
  const steps = await Step.findAll({
    where: { taskId },
    order: [["createdAt", "ASC"]],
  });

  return steps
    .map((step) => step.toJSON())
    .map((step) => {
      const rest = { ...step };
      delete rest.knowledgeScore;
      return {
        ...rest,
        result: rest.result ? rest.result.toString() : null,
      };
    });
}

async function logs({ taskId }: { taskId: string }) {
  const [taskData, steps, llm] = await Promise.all([
    get({ taskId }),
    listSteps({ taskId }),
    llmLog.listByTask({ taskId }),
  ]);

  const entries = [
    ...steps.map((step) => ({ type: "STEP" as const, ...step })),
    ...llm.logs.map((log) => ({ type: "LLM" as const, ...log })),
  ].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const number = taskData.blueprintId
    ? await Task.count({
        where: {
          blueprintId: taskData.blueprintId,
          debug: taskData.debug,
          createdAt: { [Op.lte]: taskData.createdAt },
        },
      })
    : null;

  return { task: taskData, number, totals: llm.totals, entries };
}

async function lastActivityByTask(taskIds: string[]) {
  const rows = (
    await Promise.all(
      [Step, LLMLog].map((model) =>
        (model as typeof Step).findAll({
          attributes: ["taskId", [fn("MAX", col("created_at")), "lastAt"]],
          where: { taskId: taskIds },
          group: ["taskId"],
          raw: true,
        }),
      ),
    )
  ).flat() as unknown as { taskId: string; lastAt: string | Date }[];

  return rows.reduce<Map<string, number>>((latest, { taskId, lastAt }) => {
    const time = new Date(lastAt).getTime();
    if (time > (latest.get(taskId) ?? 0)) latest.set(taskId, time);
    return latest;
  }, new Map());
}

async function lastOutputByNode({
  blueprintId,
  nodeId,
}: {
  blueprintId: string;
  nodeId: string;
}) {
  const step = await Step.findOne({
    where: {
      nodeId,
      status: "COMPLETED",
    },
    include: [
      {
        model: Task,
        as: "task",
        attributes: [],
        where: { blueprintId },
        required: true,
      },
    ],
    order: [["createdAt", "DESC"]],
  });

  if (!step) return null;

  return {
    result: step.result ? step.result.toString() : null,
    createdAt: step.createdAt,
  };
}

async function executions({ blueprintId }: { blueprintId: string }) {
  const tasks = await Task.findAll({
    where: { blueprintId },
    attributes: ["id", "description", "status", "debug", "createdAt"],
    order: [["createdAt", "ASC"]],
  });

  const lastActivity = tasks.length
    ? await lastActivityByTask(tasks.map(({ id }) => id))
    : new Map<string, number>();

  const counters = { live: 0, debug: 0 };

  return tasks
    .map((taskInstance) => {
      const { id, description, status, debug, createdAt } =
        taskInstance.toJSON();
      const number = ++counters[debug ? "debug" : "live"];
      const startedAt = new Date(createdAt).getTime();
      const finishedAt =
        status === "IN_PROGRESS" ? null : lastActivity.get(id) ?? null;

      return {
        id,
        number,
        description,
        status,
        debug,
        createdAt,
        durationMs:
          finishedAt === null ? null : Math.max(finishedAt - startedAt, 0),
      };
    })
    .reverse();
}

export default {
  create,
  get,
  count,
  update,
  waitFor,
  list,
  listWithAgents,
  listWithEffectiveStatus,
  getStep,
  addStep,
  addPinnedStep,
  resumePinnedStep,
  updateStep,
  updateStepComment,
  listSteps,
  logs,
  executions,
  lastOutputByNode,
};
