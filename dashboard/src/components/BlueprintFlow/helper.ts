export const BRANCH_NODE_TYPES = ["CONDITION", "APPROVAL"];

export function isBranchNodeType(nodeType?: string) {
  return BRANCH_NODE_TYPES.includes(nodeType ?? "");
}

export function isSwitchNodeType(nodeType?: string) {
  return nodeType === "SWITCH";
}

export type SwitchCase = {
  nodeId: string;
  label?: string;
  description?: string;
};

export function normalizeSwitchCases(node: {
  next?: string[] | null;
  properties?: { cases?: SwitchCase[] };
}): SwitchCase[] {
  const declared = node.properties?.cases ?? [];
  const byNodeId = new Map(declared.map((item) => [item.nodeId, item]));

  return (node.next ?? []).map((nodeId) => byNodeId.get(nodeId) ?? { nodeId });
}

type DefinitionNode = {
  id: string;
  type: "NORMAL" | "CONDITION" | "APPROVAL" | string;
  properties?: {
    action?: string;
    label?: string;
    instructions?: string;
    pseudocode?: string;
    pseudocodeEnabled?: boolean;
    icon?: string;
    description?: string;
    parameters?: Record<string, unknown>;
    cases?: SwitchCase[];
    [key: string]: unknown;
  };
  next?: string[] | null;
  true?: string[] | null;
  false?: string[] | null;
  createdAt?: string;
};

export type FlowDefinition =
  | DefinitionNode[]
  | { nodes: DefinitionNode[] }
  | { nodes: DefinitionNode[] };

export type DefinitionGraphNode = {
  id: string;
  label: string;
  nodeType: DefinitionNode["type"];
  action?: string;
  description?: string;
  icon?: string;
  createdAt?: string;
  raw: DefinitionNode;
  connectorType: "decision" | "default";
  cases?: SwitchCase[];
  next?: string | string[];
  trueNext?: string[];
  falseNext?: string[];
  changeType?: "added" | "modified" | "removed" | "unchanged";
};

export type DefinitionGraph = {
  nodes: Record<string, DefinitionGraphNode>;
  roots: string[];
};

export function buildDefinitionGraph(
  definition: FlowDefinition
): DefinitionGraph {
  let list: DefinitionNode[] = [];

  if (Array.isArray(definition)) {
    list = definition;
  } else if (
    definition &&
    typeof definition === "object" &&
    "nodes" in definition &&
    Array.isArray(definition.nodes)
  ) {
    list = definition.nodes;
  }

  if (!Array.isArray(list) || list.length === 0) {
    return { nodes: {}, roots: [] };
  }

  const nodes: Record<string, DefinitionGraphNode> = {};
  const referenced = new Set<string>();

  for (const node of list) {
    const props = node.properties ?? {};

    const label =
      props.label ??
      (typeof props.action === "string"
        ? props.action.replace(/^PLATFORM:/i, "")
        : undefined) ??
      node.id;

    nodes[node.id] = {
      id: node.id,
      label,
      nodeType: node.type,
      action: typeof props.action === "string" ? props.action : undefined,
      description:
        typeof props.description === "string" ? props.description : undefined,
      icon: typeof props.icon === "string" ? props.icon : undefined,
      createdAt: node.createdAt,
      raw: node,
      connectorType: isBranchNodeType(node.type) ? "decision" : "default",
      ...(isSwitchNodeType(node.type) && {
        cases: normalizeSwitchCases(node),
      }),
    };
  }

  for (const node of list) {
    const id = node.id;
    const nextIds: string[] = [];

    if (Array.isArray(node.next)) {
      nextIds.push(...node.next);
    }

    const trueNext = node["true"];
    if (Array.isArray(trueNext)) {
      nextIds.push(...trueNext);
      nodes[id].trueNext = trueNext;
    }

    const falseNext = node["false"];
    if (Array.isArray(falseNext)) {
      nextIds.push(...falseNext);
      nodes[id].falseNext = falseNext;
    }

    if (nextIds.length === 1) {
      nodes[id].next = nextIds[0];
    } else if (nextIds.length > 1) {
      nodes[id].next = nextIds;
    }

    for (const childId of nextIds) {
      referenced.add(childId);
    }
  }

  const roots = list.map((n) => n.id).filter((id) => !referenced.has(id));

  return { nodes, roots };
}

function childIdsOf(node: DefinitionGraphNode): string[] {
  const ids: string[] = [];

  if (Array.isArray(node.next)) {
    ids.push(...node.next);
  } else if (typeof node.next === "string") {
    ids.push(node.next);
  }

  if (node.trueNext) ids.push(...node.trueNext);
  if (node.falseNext) ids.push(...node.falseNext);

  return ids;
}

export function getAncestorNodes(
  graph: DefinitionGraph,
  nodeId: string
): DefinitionGraphNode[] {
  const parentsById = new Map<string, Set<string>>();

  for (const node of Object.values(graph.nodes)) {
    for (const childId of childIdsOf(node)) {
      if (!parentsById.has(childId)) parentsById.set(childId, new Set());
      parentsById.get(childId)!.add(node.id);
    }
  }

  const visited = new Set<string>();
  const queue = [...(parentsById.get(nodeId) ?? [])];

  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id) || id === nodeId) continue;
    visited.add(id);
    queue.push(...(parentsById.get(id) ?? []));
  }

  return [...visited]
    .map((id) => graph.nodes[id])
    .filter((node): node is DefinitionGraphNode => Boolean(node));
}

export function canConnectNodes(
  graph: DefinitionGraph,
  sourceNodeId: string,
  targetNodeId: string
): boolean {
  if (sourceNodeId === targetNodeId) return false;
  const targetNode = graph.nodes[targetNodeId];
  if (!targetNode || targetNode.nodeType === "START") return false;
  const ancestorsOfSource = getAncestorNodes(graph, sourceNodeId);
  if (ancestorsOfSource.some((n) => n.id === targetNodeId)) return false;
  return true;
}

const BY_NODE_REF_PATTERN = /^byNode\.([^.]+)\.result(?:\.(.+))?$/;

export function isRefValue(value: unknown): value is { $ref: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { $ref?: unknown }).$ref === "string"
  );
}

const START_NODE_ID = "__start__";

function buildSyntheticNode(
  id: string,
  nodeType: "START",
  label: string,
  extra?: { icon?: string; description?: string; action?: string }
): DefinitionGraphNode {
  return {
    id,
    label,
    nodeType,
    raw: { id, type: nodeType },
    connectorType: "default",
    ...extra,
  };
}

export function addStartNode(graph: DefinitionGraph): DefinitionGraph {
  const rootIds = graph.roots.filter((id) => graph.nodes[id]);
  if (rootIds.length === 0) return graph;

  const hasApiRequestNode = rootIds.some(
    (id) => graph.nodes[id]?.nodeType === "START"
  );
  if (hasApiRequestNode) return graph;

  const nodes: DefinitionGraph["nodes"] = { ...graph.nodes };

  nodes[START_NODE_ID] = {
    ...buildSyntheticNode(START_NODE_ID, "START", "Start", {
      icon: "mdi:play",
      description: "Defines the starting point of the Blueprint",
      action: "PLATFORM:start_node",
    }),
    next: rootIds.length === 1 ? rootIds[0] : rootIds,
  };

  return { nodes, roots: [START_NODE_ID] };
}

export function parseByNodeRef(
  value: unknown
): { sourceNodeId: string; sourceField: string } | null {
  if (!isRefValue(value)) return null;
  const match = value.$ref.match(BY_NODE_REF_PATTERN);
  if (!match) return null;
  return { sourceNodeId: match[1], sourceField: match[2] ?? "result" };
}

export function buildByNodeRef(sourceNodeId: string, sourceField: string) {
  return {
    $ref:
      sourceField === "result"
        ? `byNode.${sourceNodeId}.result`
        : `byNode.${sourceNodeId}.result.${sourceField}`,
  };
}

export type NodeDependency = { id: string; label: string; isMissing: boolean };

export type NodeDependencies = {
  dependsOn: Record<string, NodeDependency[]>;
  requiredBy: Record<string, NodeDependency[]>;
  mutual: Record<string, NodeDependency[]>;
};

export type ActionDependenciesOf = (action: string) => string[] | undefined;

export function nodeDependenciesOf(
  graph: DefinitionGraph | null | undefined,
  dependenciesOf: ActionDependenciesOf
): NodeDependencies {
  const nodes = Object.values(graph?.nodes ?? {});
  const byId = new Map(nodes.map((node) => [node.id, node]));

  const requiredActionsOf = (id: string) => {
    const action = byId.get(id)?.action;
    return action ? dependenciesOf(action) ?? [] : [];
  };

  const isMutual = ([id, dependencyId]: [string, string]) => {
    const action = byId.get(id)?.action;
    return Boolean(action) && requiredActionsOf(dependencyId).includes(action);
  };

  const entryOf = (id: string): NodeDependency => ({
    id,
    label: byId.get(id)?.label || id,
    isMissing: false,
  });

  const group = (entries: [string, NodeDependency][]) =>
    entries.reduce<Record<string, NodeDependency[]>>((result, [id, entry]) => {
      (result[id] ??= []).push(entry);
      return result;
    }, Object.create(null));

  const requirements = nodes.flatMap((node) =>
    requiredActionsOf(node.id).map((action) => ({
      id: node.id,
      action,
      providers: nodes.filter(
        (other) => other.action === action && other.id !== node.id
      ),
    }))
  );

  const missing = requirements
    .filter(({ providers }) => !providers.length)
    .map(({ id, action }): [string, NodeDependency] => [
      id,
      { id: action, label: action, isMissing: true },
    ]);

  const pairs = requirements.flatMap(({ id, providers }) =>
    providers.map((provider): [string, string] => [id, provider.id])
  );
  const oneWay = pairs.filter((pair) => !isMutual(pair));

  return {
    dependsOn: group([
      ...oneWay.map(([id, dependencyId]): [string, NodeDependency] => [
        id,
        entryOf(dependencyId),
      ]),
      ...missing,
    ]),
    requiredBy: group(
      oneWay.map(([id, dependencyId]): [string, NodeDependency] => [
        dependencyId,
        entryOf(id),
      ])
    ),
    mutual: group(
      pairs
        .filter(isMutual)
        .map(([id, dependencyId]): [string, NodeDependency] => [
          id,
          entryOf(dependencyId),
        ])
    ),
  };
}

export type EdgeDependency = {
  nodeIds: string[];
  label: string;
  title: string;
  isBroken: boolean;
};

export const stripStringsAndComments = (code: string) =>
  code
    .replace(/("""|''')[\s\S]*?\1/g, " ")
    .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, " ")
    .replace(/#.*$/gm, " ");

export function edgeDependenciesOf(
  graph: DefinitionGraph | null | undefined,
  { dependsOn, mutual }: NodeDependencies
): Record<string, EdgeDependency[]> {
  const result: Record<string, EdgeDependency[]> = Object.create(null);
  if (!graph) return result;

  const source = graph;
  const labelOf = (id: string) => source.nodes[id]?.label || id;
  const isBefore = (firstId: string, lastId: string) =>
    getAncestorNodes(source, lastId).some(({ id }) => id === firstId);
  const isConnected = (id: string, otherId: string) =>
    childIdsOf(source.nodes[id]).includes(otherId) ||
    childIdsOf(source.nodes[otherId]).includes(id);
  const isSatisfied = (id: string, dependencyId: string) => {
    const action = source.nodes[dependencyId]?.action;
    return Object.values(source.nodes).some(
      (node) =>
        node.id !== id && node.action === action && isConnected(id, node.id)
    );
  };

  const add = (
    id: string,
    dependencyId: string,
    title: string,
    satisfied: boolean
  ) => {
    const isBroken = !isConnected(id, dependencyId);
    if (isBroken && satisfied) return;

    const nodeIds = [id, dependencyId];
    const label = labelOf(dependencyId);
    const firstId = isBefore(id, dependencyId) ? id : dependencyId;
    const lastId = firstId === id ? dependencyId : id;
    const firstChildId = childIdsOf(source.nodes[firstId]).find(
      (childId) => childId === lastId || isBefore(childId, lastId)
    );

    if (!firstChildId) {
      (result[id] ??= []).push({
        nodeIds,
        label,
        title: `${title}, but they are not connected`,
        isBroken: false,
      });
      return;
    }

    const lastParent = Object.values(source.nodes).find(
      (node) =>
        node.connectorType !== "decision" &&
        !isSwitchNodeType(node.nodeType) &&
        childIdsOf(node).includes(lastId) &&
        (node.id === firstId || isBefore(firstId, node.id))
    );
    const edgeId = lastParent
      ? `${lastParent.id}:${lastId}`
      : `${firstId}:${firstChildId}`;

    (result[edgeId] ??= []).push({
      nodeIds,
      label,
      title: isBroken ? `${title}, but another node is in between` : title,
      isBroken,
    });
  };

  for (const [id, entries] of Object.entries(dependsOn)) {
    for (const entry of entries) {
      if (entry.isMissing) continue;
      add(
        id,
        entry.id,
        `${labelOf(id)} depends on ${entry.label}`,
        isSatisfied(id, entry.id)
      );
    }
  }

  for (const [id, entries] of Object.entries(mutual)) {
    for (const entry of entries) {
      if (id > entry.id) continue;
      add(
        id,
        entry.id,
        `${labelOf(id)} and ${entry.label} depend on each other`,
        isSatisfied(id, entry.id) && isSatisfied(entry.id, id)
      );
    }
  }

  return result;
}
