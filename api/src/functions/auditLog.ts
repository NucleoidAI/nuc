import AuditLog from "../models/AuditLog";

async function listByTeam({ teamId }: { teamId: string }) {
  return AuditLog.findAll({
    where: { teamId },
    attributes: [
      "id",
      "actor",
      "category",
      "action",
      "environment",
      "details",
      "createdAt",
    ],
    order: [["createdAt", "DESC"]],
  });
}

export default { listByTeam };
