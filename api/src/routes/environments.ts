import EnvironmentSchema from "../schemas/Environment";
import Joi from "joi";
import environmentFn from "../functions/environment";
import express from "express";

const router = express.Router();

const params = Joi.object({
  environmentId: Joi.string().guid().required(),
});

router.get("/", async (req, res) => {
  const { projectId: teamId } = req.session;

  res.status(200).json(await environmentFn.list({ teamId }));
});

router.post("/", async (req, res) => {
  const { projectId: teamId } = req.session;
  const body = EnvironmentSchema.create.safeParse(req.body);

  if (!body.success) {
    return res
      .status(400)
      .json({ error: "INVALID_ENVIRONMENT", issues: body.error.issues });
  }

  const created = await environmentFn.create({ teamId, ...body.data });

  if (created.conflict) {
    return res.status(409).json({ error: "ENVIRONMENT_NAME_TAKEN" });
  }

  res.status(201).json(created.environment);
});

router.put("/:environmentId", async (req, res) => {
  const { projectId: teamId } = req.session;
  const { environmentId } = Joi.attempt(req.params, params);
  const body = EnvironmentSchema.update.safeParse(req.body);

  if (!body.success) {
    return res
      .status(400)
      .json({ error: "INVALID_ENVIRONMENT", issues: body.error.issues });
  }

  const updated = await environmentFn.update({
    teamId,
    environmentId,
    ...body.data,
  });

  if (updated.outcome === "LOCKED") {
    return res.status(409).json({ error: "NO_ENVIRONMENT_LOCKED" });
  }

  if (updated.outcome === "CONFLICT") {
    return res.status(409).json({ error: "ENVIRONMENT_NAME_TAKEN" });
  }

  res.status(200).json(updated.environment);
});

router.delete("/:environmentId", async (req, res) => {
  const { projectId: teamId } = req.session;
  const { environmentId } = Joi.attempt(req.params, params);

  const removed = await environmentFn.remove({ teamId, environmentId });

  if (removed.isLocked) {
    return res.status(409).json({ error: "NO_ENVIRONMENT_LOCKED" });
  }

  res.status(204).end();
});

export default router;
