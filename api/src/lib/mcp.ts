import McpClient from "../../../mcp/McpClient";
import environmentFn from "../functions/environment";
import { defaultsOf, processEnvOf } from "./environments";
import mcpServer from "../functions/mcpServer";
import platform from "@canmingir/link-express";

async function connect({
  name,
  teamId,
  agentId,
  environmentId,
}: {
  name: string;
  teamId?: string | null;
  agentId?: string | null;
  environmentId?: string | null;
}) {
  await mcpServer.assertAssigned({ serverId: name, teamId, agentId });

  const mcpClient = new McpClient({
    name,
    version: "1.0.0",
  });

  const { environmentVariables } = await mcpServer.getServer({
    serverId: name,
  });

  const env = processEnvOf({
    ...defaultsOf(environmentVariables),
    ...(await environmentFn.values({
      serverId: name,
      environmentId:
        environmentId ?? (await environmentFn.defaultId({ teamId })),
    })),
  });

  try {
    await mcpClient.connectToServer({ env });

    return mcpClient;
  } catch (error) {
    platform.logger.error(error);
    throw error;
  }
}

export default { connect };
