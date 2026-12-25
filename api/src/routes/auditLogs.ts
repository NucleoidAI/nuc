import auditLog from "../functions/auditLog";
import express from "express";

const router = express.Router();

router.get("/", async (req, res) => {
  const { projectId: teamId } = req.session;

  const logs = await auditLog.listByTeam({ teamId });
  res.status(200).json(logs);
});

export default router;
