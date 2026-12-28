import http from "@canmingir/link/platform/http";
import useApi from "./useApi";
import { useEvent } from "@nucleoidai/react-event";

export type AuditLogDetail = {
  label: string;
  value: string | null;
};

export type AuditLogRecord = {
  id: string;
  actor: string | null;
  category: string;
  action: string;
  environment: string | null;
  details: AuditLogDetail[] | null;
  createdAt: string;
};

export type AuditLogFilters = {
  from?: string;
  to?: string;
  actor?: string;
  category?: string;
  action?: string;
  environment?: string;
  page?: number;
  limit?: number;
};

function useAuditLogs(filters: AuditLogFilters = {}) {
  const { from, to, actor, category, action, environment, page, limit } =
    filters;
  const { Api } = useApi();
  const [teamSelected] = useEvent("PROJECT_SELECTED", { projectId: null });

  const { data, loading, error, fetch } = Api(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (actor) params.set("actor", actor);
    if (category) params.set("category", category);
    if (action) params.set("action", action);
    if (environment) params.set("environment", environment);
    if (page) params.set("page", String(page));
    if (limit) params.set("limit", String(limit));

    const queryString = params.toString();
    return http.get(`/audit-logs${queryString ? `?${queryString}` : ""}`);
  }, [
    from,
    to,
    actor,
    category,
    action,
    environment,
    page,
    limit,
    teamSelected,
  ]);

  const isPaginated = Boolean(data && !Array.isArray(data));

  const auditLogs: AuditLogRecord[] = isPaginated
    ? data.items
    : Array.isArray(data)
    ? data
    : [];
  const total: number = isPaginated ? data.total : auditLogs.length;

  return { auditLogs, total, loading, error, fetch };
}

export default useAuditLogs;
