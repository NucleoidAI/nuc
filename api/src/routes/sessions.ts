import Agent from "../models/Agent";
import Conversation from "../models/Conversation";
import Joi from "joi";
import Session from "../models/Session";
import environmentFn from "../functions/environment";
import express from "express";
import session from "../functions/session";

const router = express.Router();

router.post("/", async (req, res) => {
  const { projectId: teamId } = req.session;

  const { type, agentId, blueprintId, environmentId, variables, debug } =
    Joi.attempt(
      req.body,
      Joi.object({
        type: Joi.string().valid("CHAT", "EMAIL").required(),
        agentId: Joi.string().uuid().required(),
        blueprintId: Joi.string().uuid().optional(),
        environmentId: Joi.string().uuid().optional(),
        variables: Joi.object().optional(),
        debug: Joi.boolean().optional(),
      })
    );

  const agent = await Agent.findByPk(agentId);

  if (agent?.teamId !== teamId) {
    return res.status(401).end();
  }

  if (
    environmentId &&
    !(await environmentFn.belongsToTeam({ teamId, environmentId }))
  ) {
    return res.status(400).json({ error: "ENVIRONMENT_NOT_FOUND" });
  }

  const sessionInstance = await session.create({
    type,
    agentId,
    blueprintId,
    environmentId,
    variables,
    debug,
  });

  return res.status(200).json(sessionInstance);
});

router.post("/:sessionId", async (req, res) => {
  const { projectId: teamId } = req.session;
  const { sessionId } = req.params;

  const { content } = Joi.attempt(
    req.body,
    Joi.object({
      content: Joi.string().required(),
    })
  );

  const sessionInstance = await Session.findByPk(sessionId);

  if (!sessionInstance) {
    return res.status(404).end();
  }

  const agentInstance = await Agent.findByPk(
    sessionInstance.agentId
  );

  if (agentInstance?.teamId !== teamId) {
    return res.status(401).end();
  }

  const conversation = await session.addConversation({
    sessionId,
    role: "USER",
    agentId: sessionInstance.agentId,
    content,
  });

  return res.status(200).json(conversation);
});

router.get("/:id", async (req, res) => {
  const { id } = req.params;
  const teamId = req.session.projectId;

  const session = await Session.findByPk(id);

  if (!session) {
    return res.status(404).end();
  }

  const agent = await Agent.findByPk(session.agentId);

  if (agent && agent.teamId !== teamId) {
    return res.status(401).end();
  }

  const sessionConversations = await Conversation.findAll({
    where: { sessionId: session.id },
    order: [["createdAt", "ASC"]],
  });

  return res.json(sessionConversations);
});

export default router;
