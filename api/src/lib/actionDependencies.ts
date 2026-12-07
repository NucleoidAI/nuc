type ActionNode = {
  id: string;
  properties?: { action?: unknown; label?: unknown } | null;
};

function actionOf(node: ActionNode) {
  const action = node?.properties?.action;

  return typeof action === "string" && action !== "" ? action : undefined;
}

function actionDependencyErrors({
  nodes,
  dependenciesOf,
}: {
  nodes: ActionNode[];
  dependenciesOf: (action: string) => string[] | undefined;
}): string[] {
  const usedActions = new Set(nodes.map(actionOf).filter(Boolean));

  return nodes.flatMap((node) => {
    const action = actionOf(node);
    if (!action) return [];

    const label =
      typeof node.properties?.label === "string"
        ? node.properties.label
        : node.id;

    return (dependenciesOf(action) ?? [])
      .filter((dependency) => !usedActions.has(dependency))
      .map(
        (dependency) =>
          `Node "${label}" uses ${action}, which requires a ${dependency} node in the same blueprint`,
      );
  });
}

export { actionDependencyErrors };
