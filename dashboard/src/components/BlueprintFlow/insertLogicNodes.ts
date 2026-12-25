import { DefinitionGraph } from "./helper";
import type { LogicRule } from "./BlueprintFlow.types";

type FlowNode = DefinitionGraph["nodes"][string];

const replaceTarget = (value: unknown, fromId: string, toId: string) => {
  if (value === fromId) return toId;
  if (Array.isArray(value)) {
    return value.map((id) => (id === fromId ? toId : id));
  }
  return value;
};

const replaceCaseTarget = (cases: unknown, fromId: string, toId: string) => {
  if (!Array.isArray(cases)) return cases;
  return cases.map((item) =>
    item?.nodeId === fromId ? { ...item, nodeId: toId } : item
  );
};

const insertLogicNodes = (
  graph: DefinitionGraph | null,
  nodeLogics: Record<string, LogicRule[]>
): DefinitionGraph | null => {
  if (!graph) return null;

  const nodes: DefinitionGraph["nodes"] = { ...graph.nodes };
  let roots = [...graph.roots];

  Object.entries(nodeLogics).forEach(([targetId, logics]) => {
    if (!logics.length || !nodes[targetId]) return;

    const logicNodeId = `logic-before-${targetId}`;
    const extra = logics.length > 1 ? ` +${logics.length - 1}` : "";

    Object.keys(nodes).forEach((id) => {
      const node = nodes[id];
      nodes[id] = {
        ...node,
        next: replaceTarget(node.next, targetId, logicNodeId),
        trueNext: replaceTarget(node.trueNext, targetId, logicNodeId),
        falseNext: replaceTarget(node.falseNext, targetId, logicNodeId),
        cases: replaceCaseTarget(node.cases, targetId, logicNodeId),
      } as FlowNode;
    });

    roots = roots.map((id) => (id === targetId ? logicNodeId : id));

    nodes[logicNodeId] = {
      id: logicNodeId,
      nodeType: "LOGIC",
      label: `${logics[0].name}${extra}`,
      summary: logics[0].description ?? undefined,
      logicCount: logics.length,
      targetNodeId: targetId,
      next: targetId,
    } as unknown as FlowNode;
  });

  return { ...graph, roots, nodes };
};

export default insertLogicNodes;
