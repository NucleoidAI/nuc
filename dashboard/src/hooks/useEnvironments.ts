import http from "@canmingir/link/platform/http";
import { useCallback, useEffect, useMemo, useState } from "react";

export type EnvironmentVariable = {
  key: string;
  value: string | null;
  secret: boolean;
  hasValue?: boolean;
  serverId?: string;
};

export type Environment = {
  id: string;
  teamId: string;
  name: string;
  isDefault: boolean;
  variables: EnvironmentVariable[];
};

export type EnvironmentInput = {
  name?: string;
  variables?: EnvironmentVariable[];
};

const BASE_PATH = "/environments";

function errorMessageOf(error: unknown): string {
  const response = (
    error as { response?: { data?: { error?: string; message?: string } } }
  )?.response;

  if (response?.data?.error === "ENVIRONMENT_NAME_TAKEN") {
    return "An environment with this name already exists.";
  }

  if (response?.data?.error === "NO_ENVIRONMENT_LOCKED") {
    return "No environment can't be renamed or deleted.";
  }

  return (
    response?.data?.message ??
    (error instanceof Error ? error.message : "Request failed")
  );
}

function useEnvironments() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await http.get<Environment[]>(BASE_PATH);
      setEnvironments(data ?? []);
      setError(null);
    } catch (reloadError) {
      setEnvironments([]);
      setError(errorMessageOf(reloadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const mutate = useCallback(
    async (request: () => Promise<unknown>) => {
      try {
        await request();
        setError(null);
        await reload();
        return null;
      } catch (mutationError) {
        const message = errorMessageOf(mutationError);
        setError(message);
        return message;
      }
    },
    [reload]
  );

  const create = useCallback(
    (input: EnvironmentInput) => mutate(() => http.post(BASE_PATH, input)),
    [mutate]
  );

  const update = useCallback(
    (environmentId: string, input: EnvironmentInput) =>
      mutate(() => http.put(`${BASE_PATH}/${environmentId}`, input)),
    [mutate]
  );

  const remove = useCallback(
    (environmentId: string) =>
      mutate(() => http.delete(`${BASE_PATH}/${environmentId}`)),
    [mutate]
  );

  return { environments, loading, error, reload, create, update, remove };
}

export function useEnvironmentKeys(serverId?: string): string[] {
  const { environments } = useEnvironments();

  return useMemo(
    () =>
      Array.from(
        new Set(
          environments.flatMap(({ variables }) =>
            variables
              .filter(
                (variable) =>
                  !variable.serverId || variable.serverId === serverId
              )
              .map(({ key }) => key)
          )
        )
      ).sort((left, right) => left.localeCompare(right)),
    [environments, serverId]
  );
}

export default useEnvironments;
