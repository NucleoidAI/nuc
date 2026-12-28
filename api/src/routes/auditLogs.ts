import auditLog from "../functions/auditLog";
import express from "express";

const router = express.Router();

function toPositiveInteger(value?: string) {
  if (value === undefined) return undefined;

  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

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

  const pageNumber = toPositiveInteger(page);
  const limitNumber = toPositiveInteger(limit);

  if (pageNumber === null || limitNumber === null) {
    return res
      .status(400)
      .json({ message: "page and limit must be positive integers" });
  }

  const logs = await auditLog.listByTeam({
    teamId,
    from,
    to,
    actor,
    category,
    action,
    environment,
    page: pageNumber,
    limit: limitNumber,
  });

  return res.status(200).json(logs);
});

export default router;
