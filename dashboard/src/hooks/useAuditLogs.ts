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

function useAuditLogs() {
  const { Api } = useApi();

  const { data, loading, error, fetch } = Api(
    () => http.get("/audit-logs"),
    []
  );

  const auditLogs: AuditLogRecord[] = Array.isArray(data) ? data : [];

  return { auditLogs, loading, error, fetch };
}

export default useAuditLogs;
