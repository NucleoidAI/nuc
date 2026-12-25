import AuditLog from "../models/AuditLog";
import { Op } from "sequelize";

async function listByTeam({
  teamId,
  from,
  to,
}: {
  teamId: string;
  from?: string;
  to?: string;
}) {
  return AuditLog.findAll({
    where: {
      teamId,
      ...(from && to ? { createdAt: { [Op.between]: [from, to] } } : {}),
    },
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
