import http from "@canmingir/link/platform/http";
import useApi from "./useApi";

import { publish, useEvent } from "@nucleoidai/react-event";

export type Knowledge = {
  id: string;
  type: string;
  text: string;
  url: string;
  question: string;
  answer: string;
  agentId: string;
  status: string;
  createdAt: string;
  teamId: string;
  blueprintId?: string;
  organizationId?: string;
};

export type KnowledgeInput = {
  type: string;
  text?: string;
  url?: string;
  question?: string;
  answer?: string;
  blueprintId?: string;
  organizationId?: string;
};

type DependencyArray = object[];

function useKnowledge() {
  const { Api } = useApi();

  const [knowledgeCreated] = useEvent("KNOWLEDGE_CREATED", null);
  const [knowledgeUpdated] = useEvent("KNOWLEDGE_UPDATED", null);
  const [knowledgeDeleted] = useEvent("KNOWLEDGE_DELETED", null);
  const [knowledgeStatusChanged] = useEvent("KNOWLEDGE_STATUS_CHANGED", null);

  const getKnowledge = (
    knowledgeId: string,
    fetchState: DependencyArray = []
  ) => {
    const eventDependencies = [
      knowledgeUpdated,
      knowledgeStatusChanged,
      knowledgeDeleted,
    ];

    const { data, loading, error, fetch } = Api(
      () => http.get(`/knowledge/${knowledgeId}`),
      [knowledgeId, ...eventDependencies, ...fetchState]
    );

    return {
      knowledge: data,
      loading,
      error,
      fetch,
    };
  };

  const getTeamKnowledges = (
    teamId: string,
    pagination: { page?: number; limit?: number; type?: string } = {},
    fetchState: DependencyArray = []
  ) => {
    const { page, limit, type } = pagination;
    const eventDependencies = [
      knowledgeCreated,
      knowledgeUpdated,
      knowledgeDeleted,
      knowledgeStatusChanged,
    ];

    const { data, loading, error, fetch } = Api(() => {
      if (!teamId) {
        return null;
      }

      const params = new URLSearchParams({ teamId });
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      if (type) params.set("type", type);

      return http.get(`/knowledge?${params.toString()}`);
    }, [teamId, page, limit, type, ...eventDependencies, ...fetchState]);

    const isPaginated = Boolean(data && !Array.isArray(data));

    if (data) {
      publish("KNOWLEDGE_LOADED", {
        knowledge: isPaginated ? data.items : data,
      });
    }

    return {
      knowledges: isPaginated ? data.items : data,
      total: isPaginated ? data.total : undefined,
      loading,
      error,
      fetch,
    };
  };

  const getAgentKnowledges = (
    agentId: string,
    pagination: { page?: number; limit?: number; type?: string } = {},
    fetchState: DependencyArray = []
  ) => {
    const { page, limit, type } = pagination;
    const eventDependencies = [
      knowledgeCreated,
      knowledgeUpdated,
      knowledgeDeleted,
      knowledgeStatusChanged,
    ];

    const { data, loading, error, fetch } = Api(() => {
      if (!agentId) {
        return null;
      }

      const params = new URLSearchParams({ agentId });
      if (page) params.set("page", String(page));
      if (limit) params.set("limit", String(limit));
      if (type) params.set("type", type);

      return http.get(`/knowledge?${params.toString()}`);
    }, [agentId, page, limit, type, ...eventDependencies, ...fetchState]);

    const isPaginated = Boolean(data && !Array.isArray(data));

    if (data) {
      publish("KNOWLEDGE_LOADED", {
        knowledge: isPaginated ? data.items : data,
      });
    }

    return {
      knowledges: isPaginated ? data.items : data,
      total: isPaginated ? data.total : undefined,
      loading,
      error,
      fetch,
    };
  };

  const createKnowledge = async (
    knowledge: KnowledgeInput,
    agentId: string,
    teamId?: string,
    blueprintId?: string,
    organizationId?: string,
    taskId?: string
  ) => {
    const response = await http.post("/knowledge", {
      url: knowledge.url,
      text: knowledge.text,
      question: knowledge.question,
      answer: knowledge.answer,
      agentId: agentId,
      teamId: teamId,
      blueprintId: blueprintId || knowledge.blueprintId,
      organizationId: organizationId || knowledge.organizationId,
      type: knowledge.type,
      taskId: taskId,
    });

    if (response && response.data) {
      publish("KNOWLEDGE_CREATED", { knowledge: response.data });
    }

    return response.data;
  };

  const deleteKnowledge = async (knowledge: Knowledge) => {
    if (!knowledge || !knowledge.id) {
      return null;
    }

    const response = await http.delete(`/knowledge/${knowledge.id}`);

    if (response) {
      publish("KNOWLEDGE_DELETED", { knowledge: knowledge.id });
    }

    return response.data;
  };

  const changeKnowledgeStatus = async (knowledgeId: string, status: string) => {
    const result = await http.patch(`/knowledge/${knowledgeId}/status`, {
      status,
    });

    if (result.data) {
      publish("KNOWLEDGE_STATUS_CHANGED", { knowledge: result.data });
    }

    return result.data;
  };

  return {
    getKnowledge,
    getTeamKnowledges,
    getAgentKnowledges,
    createKnowledge,
    deleteKnowledge,
    changeKnowledgeStatus,
  };
}

export default useKnowledge;
