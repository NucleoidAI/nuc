import AuditLog from "../models/AuditLog";
import { Op } from "sequelize";
import { paginate } from "@canmingir/link-express/pagination";

async function listByTeam({
  teamId,
  from,
  to,
  actor,
  category,
  action,
  environment,
  page,
  limit,
}: {
  teamId: string;
  from?: string;
  to?: string;
  actor?: string;
  category?: string;
  action?: string;
  environment?: string;
  page?: number;
  limit?: number;
}) {
  const findOptions = {
    where: {
      teamId,
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { [Op.gte]: from } : {}),
              ...(to ? { [Op.lte]: to } : {}),
            },
          }
        : {}),
      ...(actor ? { actor: { [Op.like]: `%${actor}%` } } : {}),
      ...(category ? { category } : {}),
      ...(action ? { action } : {}),
      ...(environment ? { environment } : {}),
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
    order: [["createdAt", "DESC"]] as [string, "DESC"][],
  };

  const isPaginated = Boolean(page && limit);

  if (isPaginated) {
    const { items, total } = await paginate(AuditLog, findOptions, {
      page,
      limit,
    });

    return { items, total, page, limit };
  }

  return AuditLog.findAll(findOptions);
}

export default { listByTeam };
