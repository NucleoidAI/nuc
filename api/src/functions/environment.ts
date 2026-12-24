import {
  type EnvironmentVariable,
  type EnvironmentVariableInput,
  maskVariables,
  mergeVariables,
  valuesOf,
  variablesFor,
} from "../lib/environments";
import Agent from "../models/Agent";
import Environment from "../models/Environment";
import { NotFoundError } from "@canmingir/link-express/error";
import { Op } from "sequelize";
import Session from "../models/Session";

async function list({ teamId }: { teamId: string }) {
  const hasNoEnvironment = await Environment.count({
    where: { teamId, isDefault: true },
  });

  if (!hasNoEnvironment) {
    await Environment.create({ teamId, isDefault: true, variables: [] });
  }

  const environments = await Environment.findAll({
    where: { teamId },
    order: [
      ["isDefault", "DESC"],
      ["createdAt", "ASC"],
    ],
  });

  return environments.map((environment) => {
    const { variables, ...rest } = environment.toJSON();
    return { ...rest, variables: maskVariables(variables ?? []) };
  });
}

async function create({
  teamId,
  name,
  variables = [],
}: {
  teamId: string;
  name: string;
  variables?: EnvironmentVariableInput[];
}) {
  const sameNameCount = await Environment.count({ where: { teamId, name } });

  if (sameNameCount > 0) {
    return { conflict: true as const };
  }

  const environment = await Environment.create({
    teamId,
    name,
    isDefault: false,
    variables: mergeVariables({ previous: [], next: variables }),
  });

  const { variables: stored, ...rest } = environment.toJSON();

  return {
    conflict: false as const,
    environment: { ...rest, variables: maskVariables(stored ?? []) },
  };
}

async function update({
  teamId,
  environmentId,
  name,
  variables,
}: {
  teamId: string;
  environmentId: string;
  name?: string;
  variables?: EnvironmentVariableInput[];
}) {
  const environment = await Environment.findOne({
    where: { id: environmentId, teamId },
  });

  if (!environment) {
    throw new NotFoundError();
  }

  const isRenamed = name !== undefined && name !== environment.name;

  if (isRenamed && environment.isDefault) {
    return { outcome: "LOCKED" as const };
  }

  const sameNameCount = isRenamed
    ? await Environment.count({
        where: { teamId, name, id: { [Op.ne]: environmentId } },
      })
    : 0;

  if (sameNameCount > 0) {
    return { outcome: "CONFLICT" as const };
  }

  await environment.update({
    ...(isRenamed && { name }),
    ...(variables !== undefined && {
      variables: mergeVariables({
        previous: environment.variables ?? [],
        next: variables,
      }),
    }),
  });

  const { variables: stored, ...rest } = environment.toJSON();

  return {
    outcome: "UPDATED" as const,
    environment: { ...rest, variables: maskVariables(stored ?? []) },
  };
}

async function remove({
  teamId,
  environmentId,
}: {
  teamId: string;
  environmentId: string;
}) {
  const environment = await Environment.findOne({
    where: { id: environmentId, teamId },
  });

  if (!environment) {
    throw new NotFoundError();
  }

  if (environment.isDefault) {
    return { isLocked: true as const };
  }

  await environment.destroy();
  await Session.update({ environmentId: null }, { where: { environmentId } });

  return { isLocked: false as const };
}

async function createDefault({ teamId }: { teamId: string }) {
  const [environment] = await Environment.findOrCreate({
    where: { teamId, isDefault: true },
    defaults: { teamId, variables: [] },
  });

  return environment;
}

async function teamOfAgent({ agentId }: { agentId?: string | null }) {
  if (!agentId) return null;

  const agent = await Agent.findByPk(agentId, { attributes: ["teamId"] });

  return agent?.teamId ?? null;
}

async function resolve({
  teamId,
  sessionId,
  environmentId,
  name,
}: {
  teamId?: string | null;
  sessionId?: string | null;
  environmentId?: string | null;
  name?: string | null;
}): Promise<{ found: true; environmentId: string | null } | { found: false }> {
  const isExplicit = Boolean(environmentId ?? name);

  if (!isExplicit) {
    return {
      found: true,
      environmentId: await defaultId({ teamId, sessionId }),
    };
  }

  if (!teamId) {
    return { found: false };
  }

  const environment = await Environment.findOne({
    attributes: ["id"],
    where: {
      teamId,
      ...(environmentId && { id: environmentId }),
      ...(name && { name }),
    },
  });

  return environment
    ? { found: true, environmentId: environment.id }
    : { found: false };
}

async function belongsToTeam({
  teamId,
  environmentId,
}: {
  teamId: string;
  environmentId: string;
}) {
  const count = await Environment.count({
    where: { id: environmentId, teamId },
  });

  return count > 0;
}

async function defaultId({
  teamId,
  sessionId,
}: {
  teamId?: string | null;
  sessionId?: string | null;
}): Promise<string | null> {
  if (!teamId) return null;

  const session = sessionId
    ? await Session.findByPk(sessionId, { attributes: ["environmentId"] })
    : null;

  if (session?.environmentId) {
    return session.environmentId;
  }

  const noEnvironment = await Environment.findOne({
    attributes: ["id"],
    where: { teamId, isDefault: true },
  });

  if (noEnvironment) {
    return noEnvironment.id;
  }

  const created = await Environment.create({
    teamId,
    isDefault: true,
    variables: [],
  });

  return created.id;
}

async function variablesOf({
  environmentId,
}: {
  environmentId?: string | null;
}): Promise<EnvironmentVariable[]> {
  if (!environmentId) return [];

  const environment = await Environment.findByPk(environmentId, {
    attributes: ["variables"],
  });

  return environment?.variables ?? [];
}

async function values({
  environmentId,
  serverId,
}: {
  environmentId?: string | null;
  serverId?: string | null;
}): Promise<Record<string, string>> {
  const variables = await variablesOf({ environmentId });

  return valuesOf(variablesFor({ variables, serverId }));
}

export default {
  list,
  create,
  update,
  remove,
  createDefault,
  teamOfAgent,
  resolve,
  belongsToTeam,
  defaultId,
  variablesOf,
  values,
};
