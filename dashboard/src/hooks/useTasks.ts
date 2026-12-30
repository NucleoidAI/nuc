import http from "@canmingir/link/platform/http";
import { normalizeResult } from "../utils/formatters";
import useApi from "./useApi";
import { useState } from "react";

import { publish, useEvent } from "@nucleoidai/react-event";

type DependencyArray = object[];

type EffectiveTaskStatus =
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "AWAITING"
  | "PINNED";

function useTasks(
  agentId: string,
  initialFetchState: DependencyArray = [],
  pagination: {
    page?: number;
    limit?: number;
    status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
    search?: string;
    from?: string;
    to?: string;
  } = {}
) {
  const { Api } = useApi();
  const { page, limit, status, search, from, to } = pagination;

  const [taskStatus] = useEvent("TASK_STATUS_CHANGED", null);
  const [taskCreated] = useEvent("TASK_CREATED", null);
  const [taskStepLoading] = useEvent("TASK_STEP_LOADED", null);

  const [currentSteps, setCurrentSteps] = useState([]);
  const [stepsLoading, setStepsLoading] = useState(false);

  const getTasks = (fetchState: DependencyArray = []) => {
    const eventDependencies = [taskStatus, taskCreated, taskStepLoading];

    const { data, loading, error, fetch } = Api(() => {
      if (!agentId) {
        return Promise.resolve({ data: [] });
      }

      const params = new URLSearchParams({ agentId });
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      if (status) params.set("status", status);
      if (search) params.set("search", search);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      return http.get(`/tasks?${params.toString()}`);
    }, [
      agentId,
      page,
      limit,
      status,
      search,
      from,
      to,
      ...eventDependencies,
      ...fetchState,
    ]);

    const isPaginated = Boolean(data && !Array.isArray(data));
    const items = isPaginated ? data.items : data;

    const tasks = Array.isArray(items)
      ? items.map((t) => ({
          ...t,
          result: normalizeResult(t.result),
        }))
      : [];

    if (data) publish("TASK_LOADED", items);

    return {
      tasks,
      total: isPaginated ? data.total : undefined,
      loading,
      error,
      fetch,
    };
  };

  const result = getTasks(initialFetchState);

  const getTask = async (id: string) => {
    try {
      const response = await http.get(`/tasks/${id}`);
      return {
        ...response.data,
        result: normalizeResult(response.data.result),
      };
    } catch (error) {
      return null;
    }
  };

  const getSteps = async (id: string) => {
    if (!id) return;

    setStepsLoading(true);
    try {
      const response = await http.get(`/tasks/${id}/steps`);
      setCurrentSteps(response.data);
      publish("TASK_STEP_LOADED", response.data);
      setStepsLoading(false);
      return response.data;
    } catch (error) {
      setStepsLoading(false);
      return [];
    }
  };

  const createTask = async (task: string, agentId: string) => {
    try {
      const response = await http.post(`/tasks`, {
        description: task,
        agentId: agentId,
      });

      if (response && response.data) {
        publish("TASK_CREATED", response.data);
      }

      return response?.data;
    } catch (error) {
      return null;
    }
  };

  const updateStepComment = async (
    taskId: string,
    stepId: string,
    comment: string | null
  ) => {
    await http.patch(`/tasks/${taskId}/steps/${stepId}`, { comment });
    publish("STEP_COMMENT_UPDATED", { stepId, comment });
  };

  const getTasksWithAgents = (
    params: {
      status?: "IN_PROGRESS" | "COMPLETED" | "FAILED";
      effectiveStatus?: EffectiveTaskStatus;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    } = {}
  ) => {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.effectiveStatus)
      query.set("effectiveStatus", params.effectiveStatus);
    if (params.from) query.set("from", params.from);
    if (params.to) query.set("to", params.to);
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const queryString = query.toString();

    const path = agentId ? `/tasks/agents/${agentId}` : "/tasks/agents";

    const { data, loading, error, fetch } = Api(
      () => http.get(`${path}${queryString ? `?${queryString}` : ""}`),
      [
        agentId,
        params.status,
        params.effectiveStatus,
        params.from,
        params.to,
        params.page,
        params.limit,
        taskStatus,
        taskCreated,
      ]
    );

    const isPaginated = Boolean(data && !Array.isArray(data));
    const items = isPaginated ? data.items : data;

    return {
      tasks:
        (items as {
          id: string;
          description: string;
          status: "IN_PROGRESS" | "COMPLETED" | "FAILED";
          effectiveStatus: EffectiveTaskStatus;
          comment: string | null;
          createdAt: string;
          Agent: { id: string; name: string };
          durationMs: number;
          inputTokens: number;
          outputTokens: number;
          totalTokens: number;
        }[]) ?? [],
      total: isPaginated ? data.total : undefined,
      loading,
      error,
      fetch,
    };
  };

  return {
    tasks: result.tasks,
    total: result.total,
    loading: result.loading,
    error: result.error,
    getTasks: result.fetch,
    getTask,
    steps: currentSteps,
    stepsLoading,
    getSteps,
    createTask,
    updateStepComment,
    getTasksWithAgents,
  };
}

export default useTasks;
