import auditLog from "../functions/auditLog";
import express from "express";

const router = express.Router();

router.get("/", async (req, res) => {
  const { projectId: teamId } = req.session;
  const { from, to } = req.query as { from?: string; to?: string };

  const logs = await auditLog.listByTeam({ teamId, from, to });
  return res.status(200).json(logs);
});

export default router;
