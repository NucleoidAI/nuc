import auditLog from "../functions/auditLog";
import express from "express";

const router = express.Router();

router.get("/", async (req, res) => {
  const { projectId: teamId } = req.session;
  const { from, to, actor, category, action, environment, page, limit } =
    req.query as {
      from?: string;
      to?: string;
      actor?: string;
      category?: string;
      action?: string;
      environment?: string;
      page?: string;
      limit?: string;
    };

  const logs = await auditLog.listByTeam({
    teamId,
    from,
    to,
    actor,
    category,
    action,
    environment,
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
  });

  return res.status(200).json(logs);
});

export default router;
