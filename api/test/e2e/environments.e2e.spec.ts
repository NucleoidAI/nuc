import { ORDER_AGENT_ID, TEAM_ID } from "./fixtures/ids";
import { randomUUID } from "node:crypto";
import supertest from "supertest";

const START = "api-start";
const END = "api-end";

async function createApiBlueprint() {
  const id = randomUUID();

  const { body: blueprint } = await supertest(app)
    .put(`/blueprints/${id}`)
    .send({
      title: "Environment blueprint",
      description: "Blueprint reading environment variables",
      agentId: ORDER_AGENT_ID,
      mode: "API",
      nodes: [
        {
          id: START,
          type: "START",
          next: [END],
          properties: { label: "Request", icon: "mdi:api", fields: [] },
        },
        {
          id: END,
          type: "END",
          next: null,
          properties: {
            label: "Response",
            icon: "mdi:export",
            fields: [
              { name: "baseUrl", type: "string" },
              { name: "apiKey", type: "string" },
            ],
            parameters: {
              baseUrl: { $ref: "environment.BASE_URL" },
              apiKey: { $ref: "environment.API_KEY" },
            },
          },
        },
      ],
    })
    .expect(200);

  return blueprint;
}

async function createEnvironment(body: Record<string, unknown>) {
  const { body: environment } = await supertest(app)
    .post("/environments")
    .send(body)
    .expect(201);

  return environment;
}

const development = {
  name: "development",
  variables: [
    { key: "BASE_URL", value: "https://dev.example" },
    { key: "API_KEY", value: "dev-secret", secret: true },
  ],
};

const production = {
  name: "production",
  variables: [
    { key: "BASE_URL", value: "https://prod.example" },
    { key: "API_KEY", value: "prod-secret", secret: true },
  ],
};

async function noEnvironment() {
  const {
    body: [first],
  } = await supertest(app).get("/environments").expect(200);

  return first;
}

afterEach(async () => {
  const { default: Environment } = await import("../../src/models/Environment");

  const { default: environmentFn } = await import(
    "../../src/functions/environment"
  );

  await Environment.destroy({ where: { teamId: TEAM_ID } });
  await environmentFn.createDefault({ teamId: TEAM_ID });
});

describe("Team environments", () => {
  it("creates No environment for a new team", async () => {
    const { Project } = await import("@canmingir/link-express/models");
    const { default: Environment } = await import(
      "../../src/models/Environment"
    );

    const team = await Project.create({
      name: "Fresh Team",
      icon: ":ph:briefcase-duotone:",
    });

    const environments = await Environment.findAll({
      where: { teamId: team.id },
    });

    expect(
      environments.map(({ name, isDefault, variables }) => ({
        name,
        isDefault,
        variables,
      }))
    ).toEqual([{ name: "No environment", isDefault: true, variables: [] }]);
  });

  it("seeds No environment first, then local and land", async () => {
    const { default: environmentFn } = await import(
      "../../src/functions/environment"
    );

    const environments = await environmentFn.list({
      teamId: "b1f3c7a2-5d48-4c91-9e07-2a6db8f41c35",
    });

    expect(
      environments.map(({ name, isDefault }) => ({ name, isDefault }))
    ).toEqual([
      { name: "No environment", isDefault: true },
      { name: "local", isDefault: false },
      { name: "land", isDefault: false },
    ]);

    expect(
      environments[0].variables.find(({ key }) => key === "FEDEX_API_URL")
        ?.value
    ).toBe("http://localhost:5205");

    const land = environments.find(({ name }) => name === "land");

    expect(
      land?.variables.find(({ key }) => key === "FEDEX_API_URL")?.value
    ).toBe("https://ship.nuc.land");
    expect(land?.variables).toHaveLength(7);
  });

  it("masks secret values of a new environment", async () => {
    const created = await createEnvironment(development);

    expect(created.isDefault).toBe(false);
    expect(created.teamId).toBe(TEAM_ID);
    expect(created.variables).toEqual([
      {
        key: "BASE_URL",
        value: "https://dev.example",
        secret: false,
        hasValue: true,
      },
      { key: "API_KEY", value: null, secret: true, hasValue: true },
    ]);

    const { body: listed } = await supertest(app)
      .get("/environments")
      .expect(200);

    expect(JSON.stringify(listed)).not.toContain("dev-secret");
  });

  it("never makes a new environment the default", async () => {
    const created = await createEnvironment({
      ...development,
      isDefault: true,
    });

    expect(created.isDefault).toBe(false);
  });

  it("rejects a variable key reserved for the system", async () => {
    const response = await supertest(app)
      .post("/environments")
      .send({
        name: "unsafe",
        variables: [{ key: "NODE_OPTIONS", value: "x" }],
      })
      .expect(400);

    expect(response.body.error).toBe("INVALID_ENVIRONMENT");
  });

  it("rejects a duplicate environment name", async () => {
    await supertest(app)
      .post("/environments")
      .send({ name: "No environment" })
      .expect(409);
  });

  it("runs with No environment unless an environment is named", async () => {
    const blueprint = await createApiBlueprint();
    const fallback = await noEnvironment();

    await supertest(app)
      .put(`/environments/${fallback.id}`)
      .send(development)
      .expect(409);

    await supertest(app)
      .put(`/environments/${fallback.id}`)
      .send({ variables: development.variables })
      .expect(200);

    await createEnvironment(production);

    const byDefault = await supertest(app)
      .post(`/execute/${blueprint.id}`)
      .send({})
      .expect(200);

    expect(byDefault.body).toEqual({
      baseUrl: "https://dev.example",
      apiKey: "dev-secret",
    });

    const byName = await supertest(app)
      .post(`/execute/${blueprint.id}?environment=production`)
      .send({})
      .expect(200);

    expect(byName.body).toEqual({
      baseUrl: "https://prod.example",
      apiKey: "prod-secret",
    });
  }, 60_000);

  it("fails a run whose reference is missing from No environment", async () => {
    const blueprint = await createApiBlueprint();

    const response = await supertest(app)
      .post(`/execute/${blueprint.id}`)
      .send({})
      .expect(422);

    expect(response.body.error).toBe("TASK_FAILED");
  }, 60_000);

  it("returns 400 for an unknown environment name", async () => {
    const blueprint = await createApiBlueprint();

    const response = await supertest(app)
      .post(`/execute/${blueprint.id}?environment=missing`)
      .send({})
      .expect(400);

    expect(response.body).toEqual({ error: "ENVIRONMENT_NOT_FOUND" });
  });

  it("keeps a stored secret when an update leaves its value empty", async () => {
    const blueprint = await createApiBlueprint();
    const environment = await createEnvironment(development);

    await supertest(app)
      .put(`/environments/${environment.id}`)
      .send({
        variables: [
          { key: "BASE_URL", value: "https://dev2.example" },
          { key: "API_KEY", value: null, secret: true },
        ],
      })
      .expect(200);

    const response = await supertest(app)
      .post(`/execute/${blueprint.id}?environment=development`)
      .send({})
      .expect(200);

    expect(response.body).toEqual({
      baseUrl: "https://dev2.example",
      apiKey: "dev-secret",
    });
  }, 60_000);

  it("lets environments hold different variables", async () => {
    const small = await createEnvironment({
      name: "small",
      variables: [{ key: "ONLY_HERE", value: "1" }],
    });
    const large = await createEnvironment(production);

    expect(small.variables).toHaveLength(1);
    expect(large.variables).toHaveLength(2);
  });

  it("refuses to delete or rename No environment", async () => {
    const fallback = await noEnvironment();

    const deleted = await supertest(app)
      .delete(`/environments/${fallback.id}`)
      .expect(409);

    expect(deleted.body).toEqual({ error: "NO_ENVIRONMENT_LOCKED" });

    const renamed = await supertest(app)
      .put(`/environments/${fallback.id}`)
      .send({ name: "renamed" })
      .expect(409);

    expect(renamed.body).toEqual({ error: "NO_ENVIRONMENT_LOCKED" });
  });

  it("recreates No environment when a team has none", async () => {
    const { default: Environment } = await import(
      "../../src/models/Environment"
    );

    await Environment.destroy({ where: { teamId: TEAM_ID } });

    const { body: listed } = await supertest(app)
      .get("/environments")
      .expect(200);

    expect(listed.map(({ name, isDefault }) => ({ name, isDefault }))).toEqual([
      { name: "No environment", isDefault: true },
    ]);
  });
});

describe("Session environment", () => {
  it("runs tasks of a session with the environment chosen at start", async () => {
    const selected = await createEnvironment(production);

    const { body: session } = await supertest(app)
      .post("/sessions")
      .send({
        type: "CHAT",
        agentId: ORDER_AGENT_ID,
        environmentId: selected.id,
      })
      .expect(200);

    expect(session.environmentId).toBe(selected.id);

    const { default: taskFn } = await import("../../src/functions/task");
    const { default: environmentFn } = await import(
      "../../src/functions/environment"
    );

    const task = await taskFn.create({
      agentId: ORDER_AGENT_ID,
      description: "Session task",
      sessionId: session.id,
    });

    expect(task.environmentId).toBe(selected.id);

    await supertest(app).delete(`/environments/${selected.id}`).expect(204);

    expect(
      await environmentFn.defaultId({ teamId: TEAM_ID, sessionId: session.id })
    ).toBe((await noEnvironment()).id);
  });

  it("runs tasks of a session without an environment with No environment", async () => {
    const { body: session } = await supertest(app)
      .post("/sessions")
      .send({ type: "CHAT", agentId: ORDER_AGENT_ID })
      .expect(200);

    const { default: taskFn } = await import("../../src/functions/task");

    const task = await taskFn.create({
      agentId: ORDER_AGENT_ID,
      description: "Session task",
      sessionId: session.id,
    });

    expect(task.environmentId).toBe((await noEnvironment()).id);
  });

  it("rejects starting a session with another team's environment", async () => {
    const response = await supertest(app)
      .post("/sessions")
      .send({
        type: "CHAT",
        agentId: ORDER_AGENT_ID,
        environmentId: randomUUID(),
      })
      .expect(400);

    expect(response.body).toEqual({ error: "ENVIRONMENT_NOT_FOUND" });
  });
});

describe("MCP process env", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function mcpEnvForSession(body: Record<string, unknown>) {
    const { default: McpClient } = await import("../../../mcp/McpClient");
    const { default: mcp } =
      jest.requireActual<typeof import("../../src/lib/mcp")>(
        "../../src/lib/mcp"
      );
    const { default: taskFn } = await import("../../src/functions/task");

    const connectToServer = jest
      .spyOn(McpClient.prototype, "connectToServer")
      .mockResolvedValue(undefined);

    const { body: session } = await supertest(app)
      .post("/sessions")
      .send({ type: "CHAT", agentId: ORDER_AGENT_ID, ...body })
      .expect(200);

    const task = await taskFn.create({
      agentId: ORDER_AGENT_ID,
      description: "MCP task",
      sessionId: session.id,
    });

    await mcp.connect({
      name: "slack",
      teamId: TEAM_ID,
      agentId: ORDER_AGENT_ID,
      environmentId: task.environmentId,
    });

    return connectToServer.mock.calls[0][0]?.env;
  }

  it("gives the MCP server the variables of the environment chosen for the session", async () => {
    const selected = await createEnvironment({
      name: "land",
      variables: [{ key: "FEDEX_API_URL", value: "https://ship.nuc.land" }],
    });

    expect(await mcpEnvForSession({ environmentId: selected.id })).toEqual({
      FEDEX_API_URL: "https://ship.nuc.land",
    });
  });

  it("gives the MCP server the variables of No environment when none is chosen", async () => {
    await supertest(app)
      .put(`/environments/${(await noEnvironment()).id}`)
      .send({
        variables: [
          { key: "FEDEX_API_URL", value: "http://localhost:5205" },
          { key: "FEDEX_TOKEN", value: "local-token", secret: true },
        ],
      })
      .expect(200);

    expect(await mcpEnvForSession({})).toEqual({
      FEDEX_API_URL: "http://localhost:5205",
      FEDEX_TOKEN: "local-token",
    });
  });

  it("gives each MCP server its own value for the same key", async () => {
    const { default: environmentFn } = await import(
      "../../src/functions/environment"
    );
    const selected = await createEnvironment({
      name: "scoped",
      variables: [
        { key: "SAME_API_KEY", value: "slack-key", serverId: "slack" },
        { key: "SAME_API_KEY", value: "jira-key", serverId: "jira" },
        { key: "BASE_URL", value: "https://dev.example" },
      ],
    });

    expect(await mcpEnvForSession({ environmentId: selected.id })).toEqual({
      SAME_API_KEY: "slack-key",
      BASE_URL: "https://dev.example",
    });
    expect(
      await environmentFn.values({
        environmentId: selected.id,
        serverId: "jira",
      })
    ).toEqual({ SAME_API_KEY: "jira-key", BASE_URL: "https://dev.example" });
  });

  it("rejects the same key twice within one MCP server", async () => {
    await supertest(app)
      .post("/environments")
      .send({
        name: "duplicated",
        variables: [
          { key: "SAME_API_KEY", value: "1", serverId: "slack" },
          { key: "SAME_API_KEY", value: "2", serverId: "slack" },
        ],
      })
      .expect(400);
  });
});

describe("MCP server environment variable declarations", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await supertest(app)
      .patch("/mcp-servers/slack")
      .send({ environmentVariables: [] })
      .expect(200);
  });

  it("lists the variables SAP and Oracle declare", async () => {
    const { body: servers } = await supertest(app)
      .get("/mcp-servers")
      .expect(200);

    const declaredBy = (serverId: string) =>
      servers
        .find(({ id }) => id === serverId)
        .environmentVariables.map(({ name }) => name);

    expect(declaredBy("sap")).toEqual(["SAP_API_URL"]);
    expect(declaredBy("oracle")).toEqual(["ORACLE_API_URL"]);
    expect(declaredBy("slack")).toEqual([]);
  });

  it("stores registry declarations and drops fields it does not use", async () => {
    const { body: server } = await supertest(app)
      .patch("/mcp-servers/slack")
      .send({
        environmentVariables: [
          { name: "SLACK_TOKEN", isSecret: true, format: "string" },
        ],
      })
      .expect(200);

    expect(server.environmentVariables).toEqual([
      { name: "SLACK_TOKEN", isSecret: true },
    ]);
  });

  it("starts the server with declared defaults under the environment's values", async () => {
    const { default: McpClient } = await import("../../../mcp/McpClient");
    const { default: mcp } =
      jest.requireActual<typeof import("../../src/lib/mcp")>(
        "../../src/lib/mcp"
      );
    const connectToServer = jest
      .spyOn(McpClient.prototype, "connectToServer")
      .mockResolvedValue(undefined);

    await supertest(app)
      .patch("/mcp-servers/slack")
      .send({
        environmentVariables: [
          { name: "LOG_LEVEL", default: "info" },
          { name: "BASE_URL", default: "https://default.example" },
        ],
      })
      .expect(200);

    const { id: environmentId } = await createEnvironment(development);

    await mcp.connect({ name: "slack", teamId: TEAM_ID, environmentId });

    expect(connectToServer.mock.calls[0][0]?.env).toEqual({
      LOG_LEVEL: "info",
      BASE_URL: "https://dev.example",
      API_KEY: "dev-secret",
    });
  });
});
