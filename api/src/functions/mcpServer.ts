import {
  AuthenticationError,
  NotFoundError,
} from "@canmingir/link-express/error";

import type { EnvironmentVariableDeclaration } from "../lib/environments";

import Agent from "../models/Agent";
import catalog from "../mcps";
import MCPProvider from "../models/MCPProvider";
import MCPServer from "../models/MCPServer";
import MCPServerAssignment from "../models/MCPServerAssignment";
import { Op } from "sequelize";

type Scope = {
  teamId?: string | null;
  agentId?: string | null;
};

async function assertScopeBelongsToTeam({
  teamId,
  agentId,
  sessionTeamId,
}: Scope & { sessionTeamId: string }) {
  if (teamId && teamId !== sessionTeamId) {
    throw new AuthenticationError();
  }

  if (!agentId) {
    return;
  }

  const agentInstance = await Agent.findByPk(agentId);

  if (!agentInstance) {
    throw new NotFoundError();
  }

  if (agentInstance.teamId !== sessionTeamId) {
    throw new AuthenticationError();
  }
}

async function getServer({ serverId }: { serverId: string }) {
  const serverInstance = await MCPServer.findByPk(serverId);

  if (!serverInstance) {
    throw new NotFoundError();
  }

  return serverInstance;
}

async function listTools({ serverId }: { serverId: string }) {
  const serverInstance = await getServer({ serverId });

  const providerInstance = await MCPProvider.findByPk(
    serverInstance.mcpProviderId
  );

  if (!providerInstance) {
    throw new NotFoundError();
  }

  const provider = providerInstance.name.toUpperCase();

  return catalog
    .list()
    .filter((tool) => tool.provider.toUpperCase() === provider)
    .map((tool) => ({
      id: tool.id,
      action: tool.action,
      label: tool.label,
      description: tool.description,
      icon: tool.icon,
      direction: tool.direction,
      inputSchema: tool.inputSchema,
    }));
}

async function listServers({ teamId, agentId }: Scope) {
  if (!teamId && !agentId) {
    return MCPServer.findAll({
      include: [{ model: MCPProvider, as: "provider" }],
    });
  }

  const assignments = await MCPServerAssignment.findAll({
    where: agentId ? { agentId } : { teamId },
  });

  const serverIds = assignments.map((assignment) => assignment.serverId);

  if (serverIds.length === 0) {
    return [];
  }

  return MCPServer.findAll({
    where: { id: serverIds },
    include: [{ model: MCPProvider, as: "provider" }],
  });
}

async function createServer({
  id,
  mcpProviderId,
  description,
  icon,
  environmentVariables,
}: {
  id: string;
  mcpProviderId: string;
  description?: string;
  icon?: string;
  environmentVariables?: EnvironmentVariableDeclaration[];
}) {
  const providerInstance = await MCPProvider.findByPk(mcpProviderId);

  if (!providerInstance) {
    throw new NotFoundError();
  }

  const existing = await MCPServer.findByPk(id);

  if (existing) {
    throw new Error("MCP_SERVER_ID_ALREADY_EXISTS");
  }

  return MCPServer.create({
    id,
    mcpProviderId,
    description,
    icon,
    ...(environmentVariables && { environmentVariables }),
  });
}

async function assign({
  serverId,
  teamId,
  agentId,
}: { serverId: string } & Scope) {
  await getServer({ serverId });

  const existing = await MCPServerAssignment.findOne({
    where: {
      serverId,
      teamId: teamId ?? null,
      agentId: agentId ?? null,
    },
  });

  if (existing) {
    return existing;
  }

  return MCPServerAssignment.create({ serverId, teamId, agentId });
}

async function unassign({
  serverId,
  teamId,
  agentId,
}: { serverId: string } & Scope) {
  const assignment = await MCPServerAssignment.findOne({
    where: {
      serverId,
      teamId: teamId ?? null,
      agentId: agentId ?? null,
    },
  });

  if (!assignment) {
    throw new NotFoundError();
  }

  await assignment.destroy();
}

function assignmentScopes({ teamId, agentId }: Scope) {
  const scopes: Record<string, unknown>[] = [];

  if (teamId) {
    scopes.push({ teamId, agentId: null });
  }

  if (agentId) {
    scopes.push({ agentId });
  }

  return scopes;
}

async function listAssignedServerIds({
  teamId,
  agentId,
}: Scope): Promise<Set<string>> {
  const scopes = assignmentScopes({ teamId, agentId });

  if (scopes.length === 0) {
    return new Set();
  }

  const assignments = await MCPServerAssignment.findAll({
    where: { [Op.or]: scopes },
  });

  return new Set(assignments.map((assignment) => assignment.serverId));
}

async function assertAssigned({
  serverId,
  teamId,
  agentId,
}: { serverId: string } & Scope) {
  if (!teamId && !agentId) {
    throw new AuthenticationError();
  }

  const assignment = await MCPServerAssignment.findOne({
    where: { serverId, [Op.or]: assignmentScopes({ teamId, agentId }) },
  });

  if (!assignment) {
    throw new AuthenticationError();
  }

  return assignment;
}

async function listAssignments({ serverId }: { serverId: string }) {
  return MCPServerAssignment.findAll({ where: { serverId } });
}

export default {
  assertAssigned,
  assertScopeBelongsToTeam,
  assign,
  createServer,
  getServer,
  listAssignedServerIds,
  listAssignments,
  listServers,
  listTools,
  unassign,
};
