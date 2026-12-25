import http from "@canmingir/link/platform/http";
import useApi from "./useApi";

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

function useAuditLogs({ from, to }: { from?: string; to?: string } = {}) {
  const { Api } = useApi();

  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const queryString = query.toString();

  const { data, loading, error, fetch } = Api(
    () => http.get(`/audit-logs${queryString ? `?${queryString}` : ""}`),
    [from, to]
  );

  const auditLogs: AuditLogRecord[] = Array.isArray(data) ? data : [];

  return { auditLogs, loading, error, fetch };
}

export default useAuditLogs;
