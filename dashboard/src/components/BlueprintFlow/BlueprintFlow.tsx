import { Box } from "@mui/material";
import DiffButton from "./DiffPanel/DiffButton";
import JSONDiffPanel from "./DiffPanel/JSONDiffPanel";
import LogicPanel from "./LogicPanel";
import type { NodeFields } from "./BlueprintFlowPlugin";
import SuccessSnackbar from "./Validation/SuccessSnackbar";
import ValidationButtons from "./Validation/ValidationButtons";
import ValidationErrorView from "./Validation/ValidationErrorView";
import { blueprintFlowPlugin } from "./BlueprintFlowPlugin";
import { definitionGraphToRawNodes } from "./miniTypes";
import insertLogicNodes from "./insertLogicNodes";
import useAllIntegrations from "../../hooks/useAllIntegrations";
import {
  type ApiField,
  isApiNodeType,
  toInputProperty,
} from "../ApiNode/apiNodes";
import { BlueprintFlowProps, type LogicRule } from "./BlueprintFlow.types";
import { Flow, FlowMiniMap } from "@canmingir/link/platform/components";
import NodeConnectionOverlay, {
  type DragState,
  type NodeDragState,
} from "./NodeConnectionOverlay";

import {
  edgeDependenciesOf,
  nodeDependenciesOf,
  stripStringsAndComments,
} from "./helper";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type FlowHandle = {
  getZoom: () => number;
  getOffset: () => { x: number; y: number };
  getContainerEl: () => HTMLElement | null;
  setCenter: (x: number, y: number, options?: { zoom?: number }) => void;
};

export default function BlueprintFlow({
  graphData,
  enrichedGraphData,
  drawerOpen,
  readOnly = false,
  hasLocalChanges,
  hasDifferences,
  validationErrors,
  showDiffPanel,
  showValidationErrors,
  saveSuccess,
  baselineNodes,
  onFlowChange,
  onAddNodeClick,
  onEditNodeClick,
  onPinNodeClick,
  onSwapBranchClick,
  onDeleteNodeClick,
  onSave,
  onShowDiff,
  onCloseDiff,
  onShowValidationErrors,
  onSaveSuccessChange,
  isSubmitting,
  isSuperviseFlow = false,
  showConnections = false,
  showLogicChecks = false,
  logicRules = [],
  onConnectParameter,
  onDisconnectParameter,
  onConnectNode,
  onOverrideParameter,
  onToggleForceNode,
  liteMode = false,
  selectedNodeId,
}: BlueprintFlowProps) {
  const flowContainerRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<FlowHandle>(null);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const [nodeDragging, setNodeDragging] = useState<NodeDragState | null>(null);
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<string[]>([]);
  const [openLogicNodeId, setOpenLogicNodeId] = useState<string | null>(null);
  const allIntegrations = useAllIntegrations();

  useEffect(() => {
    if (!showLogicChecks) setOpenLogicNodeId(null);
  }, [showLogicChecks]);

  useEffect(() => {
    if (!selectedNodeId) return;

    const frame = requestAnimationFrame(() => {
      const handle = flowRef.current;
      const containerEl = handle?.getContainerEl();
      if (!handle || !containerEl) return;

      const nodeEl = containerEl.querySelector(
        `[data-node-id="${selectedNodeId}"]`
      );
      if (!nodeEl) return;

      const nodeRect = nodeEl.getBoundingClientRect();
      const containerRect = containerEl.getBoundingClientRect();
      const zoom = handle.getZoom();
      const offset = handle.getOffset();

      const originX = containerRect.left + containerRect.width / 2;
      const originY = containerRect.top + containerRect.height / 2;
      const nodeCenterX = nodeRect.left + nodeRect.width / 2;
      const nodeCenterY = nodeRect.top + nodeRect.height / 2;

      const contentX = (nodeCenterX - originX - offset.x) / zoom;
      const contentY = (nodeCenterY - originY - offset.y) / zoom;

      handle.setCenter(contentX, contentY, { zoom });
    });

    return () => cancelAnimationFrame(frame);
  }, [selectedNodeId, enrichedGraphData]);

  const nodeFields: Record<string, NodeFields> = useMemo(() => {
    if ((!showConnections && !showLogicChecks) || !graphData?.nodes) return {};

    const result: Record<string, NodeFields> = {};
    for (const node of Object.values(graphData.nodes)) {
      if (isApiNodeType(node.nodeType)) {
        const fields = (node.raw?.properties?.fields ?? []) as ApiField[];
        const names = fields.map((field) => field.name).filter(Boolean);
        if (!names.length) continue;
        const apiFields = fields.filter((field) => field.name);
        result[node.id] =
          node.nodeType === "START"
            ? { inputs: [], outputs: names, apiFields }
            : {
                inputs: names,
                outputs: [],
                inputProperties: Object.fromEntries(
                  fields.map((field) => [field.name, toInputProperty(field)])
                ),
                apiFields,
              };
        continue;
      }

      if (node.nodeType !== "NORMAL" || !node.action) continue;
      const integration = allIntegrations.find((i) => i.action === node.action);
      if (!integration) continue;

      const inputs = integration.inputSchema?.properties
        ? Object.keys(integration.inputSchema.properties)
        : [];
      const outputs = Array.from(
        new Set([
          ...(integration.outputSchema?.properties
            ? Object.keys(integration.outputSchema.properties)
            : []),
          "result",
        ])
      );

      if (inputs.length || outputs.length) {
        result[node.id] = {
          inputs,
          outputs,
          inputProperties: integration.inputSchema?.properties,
        };
      }
    }
    return result;
  }, [showConnections, showLogicChecks, graphData, allIntegrations]);

  const nodeLogics = useMemo(() => {
    if (!showLogicChecks) return {};

    const logicCodes = logicRules.map((logic) => ({
      logic,
      code: stripStringsAndComments(logic.code ?? ""),
    }));

    const result: Record<string, LogicRule[]> = {};
    for (const nodeId of Object.keys(nodeFields)) {
      const inputs = nodeFields[nodeId].inputs;
      if (!inputs.length) continue;

      const matched = logicCodes
        .filter(({ code }) =>
          inputs.some((name) => new RegExp(`\\b${name}\\b`).test(code))
        )
        .map(({ logic }) => logic);
      if (matched.length) result[nodeId] = matched;
    }
    return result;
  }, [showLogicChecks, nodeFields, logicRules]);

  const flowData = useMemo(
    () =>
      showLogicChecks
        ? insertLogicNodes(enrichedGraphData, nodeLogics)
        : enrichedGraphData,
    [showLogicChecks, enrichedGraphData, nodeLogics]
  );
  const toOriginalNode = (node: { id: string }) =>
    enrichedGraphData?.nodes?.[node.id] ?? node;

  const boundFieldsByNode: Record<string, Set<string>> = useMemo(() => {
    if (!showConnections || !graphData?.nodes) return {};

    const result: Record<string, Set<string>> = {};
    for (const node of Object.values(graphData.nodes)) {
      const params = (
        node.raw?.properties as
          | { parameters?: Record<string, unknown> }
          | undefined
      )?.parameters;
      if (!params) continue;
      const bound = new Set(
        Object.entries(params)
          .filter(([, value]) => value !== undefined)
          .map(([field]) => field)
      );
      if (bound.size) result[node.id] = bound;
    }
    return result;
  }, [showConnections, graphData]);

  const hasForceNode = useMemo(
    () =>
      liteMode ||
      Object.values(graphData?.nodes ?? {}).some(
        (node) =>
          node.nodeType === "END" ||
          (node.raw?.properties as { force?: boolean } | undefined)?.force
      ),
    [graphData, liteMode]
  );

  const dependencies = useMemo(
    () =>
      nodeDependenciesOf(
        graphData,
        (action) =>
          allIntegrations.find((integration) => integration.action === action)
            ?.dependsOn
      ),
    [graphData, allIntegrations]
  );

  const edgeDependencies = useMemo(
    () => edgeDependenciesOf(graphData, dependencies),
    [graphData, dependencies]
  );

  const impliedConnections = useMemo(() => {
    if (!showConnections || !graphData?.nodes) return [];

    const parentsById = new Map<string, Set<string>>();
    for (const node of Object.values(graphData.nodes)) {
      const childIds: string[] = [];
      if (Array.isArray(node.next)) childIds.push(...node.next);
      else if (typeof node.next === "string") childIds.push(node.next);
      if (node.trueNext) childIds.push(...node.trueNext);
      if (node.falseNext) childIds.push(...node.falseNext);

      for (const childId of childIds) {
        if (!parentsById.has(childId)) parentsById.set(childId, new Set());
        parentsById.get(childId)!.add(node.id);
      }
    }

    const explicit = new Set<string>();
    for (const node of Object.values(graphData.nodes)) {
      const bound = boundFieldsByNode[node.id];
      if (!bound) continue;
      for (const field of bound) explicit.add(`${node.id}:${field}`);
    }

    const result: {
      sourceNodeId: string;
      targetNodeId: string;
      field: string;
    }[] = [];

    for (const node of Object.values(graphData.nodes)) {
      if (node.nodeType !== "NORMAL") continue;
      const isForce = Boolean(
        (node.raw?.properties as { force?: boolean } | undefined)?.force
      );
      if (isForce || liteMode) continue;

      const targetFields = nodeFields[node.id];
      if (!targetFields?.inputs.length) continue;

      const parents = parentsById.get(node.id);
      if (!parents?.size) continue;

      for (const field of targetFields.inputs) {
        if (explicit.has(`${node.id}:${field}`)) continue;

        for (const parentId of parents) {
          if (nodeFields[parentId]?.outputs.includes(field)) {
            result.push({
              sourceNodeId: parentId,
              targetNodeId: node.id,
              field,
            });
          }
        }
      }
    }

    return result;
  }, [showConnections, graphData, nodeFields, boundFieldsByNode, liteMode]);

  const labelForImpliedConnection = useCallback(
    (b: { sourceNodeId: string; field: string }) =>
      `"${b.field}" is passed implicitly from ${
        graphData.nodes[b.sourceNodeId]?.label ?? b.sourceNodeId
      } by matching name — mark this node as a force node to bind it explicitly.`,
    [graphData]
  );

  const miniMapNodes = useMemo(
    () => (graphData ? definitionGraphToRawNodes(graphData) : []),
    [graphData]
  );

  const miniMapStyle = (node: {
    type?: string;
    properties?: { action?: string };
  }) => {
    const isDarkGradient =
      node?.type === "CONDITION" ||
      node?.type === "SWITCH" ||
      node?.type === "START" ||
      node?.type === "END" ||
      node?.properties?.action === "PLATFORM:complete";
    if (!isDarkGradient) return {};
    return {
      gradient: { from: "#4A4F54", to: "#2E3136" },
      borderColor: "#616161",
    };
  };

  return (
    <Box
      ref={flowContainerRef}
      data-cy="blueprint-flow-canvas"
      sx={{
        width: "100%",
        height: "100%",
        position: "relative",
      }}
    >
      {!readOnly &&
        baselineNodes.length > 0 &&
        hasDifferences &&
        !drawerOpen && (
          <DiffButton
            onShowDiff={onShowDiff}
            validationErrors={validationErrors}
          />
        )}

      <Flow
        ref={flowRef as React.MutableRefObject<never>}
        data={flowData}
        plugin={blueprintFlowPlugin}
        editable={!readOnly}
        height={"100%"}
        fitViewOnMount
        fitViewOnResize
        fitViewMinZoom={0.8}
        fitViewFixedZoom={0.8}
        fitViewAlign="start"
        onChange={readOnly || showLogicChecks ? undefined : onFlowChange}
        variant="horizontal"
        impliedConnections={impliedConnections}
        showImpliedConnections={
          !readOnly && showConnections && impliedConnections.length > 0
        }
        labelForImpliedConnection={labelForImpliedConnection}
        layout="dag"
        style={() => ({
          direction: "horizontal",
          onAdd: readOnly
            ? undefined
            : (node: { id: string }) => onAddNodeClick(toOriginalNode(node)),
          onEdit: readOnly
            ? undefined
            : (node: { id: string }) => onEditNodeClick(toOriginalNode(node)),
          onPin:
            readOnly || !onPinNodeClick
              ? undefined
              : (node: { id: string }) => onPinNodeClick(toOriginalNode(node)),
          onSwapBranch: readOnly
            ? undefined
            : (node: { id: string }) => onSwapBranchClick(toOriginalNode(node)),
          onDelete: readOnly
            ? undefined
            : (node: { id: string }) => onDeleteNodeClick(toOriginalNode(node)),
          showConnections: !readOnly && showConnections,
          nodeFields,
          boundFieldsByNode,
          hasForceNode,
          onHandleDragStart: (nodeId: string, field: string) =>
            setDragging({ sourceNodeId: nodeId, sourceField: field }),
          onToggleForce: readOnly ? undefined : onToggleForceNode,
          onOverrideParameter: readOnly ? undefined : onOverrideParameter,
          onNodeHandleDragStart: readOnly
            ? undefined
            : (nodeId: string) => setNodeDragging({ sourceNodeId: nodeId }),
          liteMode,
          onLogicClick: (nodeId: string) =>
            setOpenLogicNodeId((prev) => (prev === nodeId ? null : nodeId)),
          dependencies,
          edgeDependencies,
          highlightedNodeIds,
          onHighlightNodes: setHighlightedNodeIds,
        })}
      />

      {showLogicChecks && openLogicNodeId && nodeLogics[openLogicNodeId] && (
        <LogicPanel
          nodeLabel={graphData?.nodes?.[openLogicNodeId]?.label}
          logics={nodeLogics[openLogicNodeId]}
          onClose={() => setOpenLogicNodeId(null)}
        />
      )}

      {!readOnly && (showConnections || dragging || nodeDragging) && (
        <NodeConnectionOverlay
          containerRef={flowContainerRef}
          graphData={graphData}
          dragging={showConnections ? dragging : null}
          nodeDragging={nodeDragging}
          onDragEnd={() => setDragging(null)}
          onNodeDragEnd={() => setNodeDragging(null)}
          onConnect={(binding) => onConnectParameter?.(binding)}
          onConnectNode={(sourceId, targetId) =>
            onConnectNode?.(sourceId, targetId)
          }
          onDisconnect={(targetNodeId, targetField) =>
            onDisconnectParameter?.(targetNodeId, targetField)
          }
        />
      )}

      {!isSuperviseFlow && (
        <FlowMiniMap
          nodes={miniMapNodes}
          flowContainerRef={flowContainerRef}
          style={miniMapStyle}
        />
      )}

      {!readOnly && hasDifferences && !drawerOpen && (
        <ValidationButtons
          validationErrors={validationErrors}
          setShowValidationErrors={onShowValidationErrors}
          handleSaveFlow={onSave}
          isSubmitting={isSubmitting}
          hasLocalChanges={hasLocalChanges}
        />
      )}

      {showValidationErrors && (
        <ValidationErrorView
          validationErrors={validationErrors}
          setShowValidationErrors={onShowValidationErrors}
        />
      )}

      <JSONDiffPanel
        savedNodes={baselineNodes}
        aiGeneratedFlow={null}
        currentGraphData={graphData}
        open={showDiffPanel}
        onClose={onCloseDiff}
      />

      <SuccessSnackbar
        saveSuccess={saveSuccess}
        setSaveSuccess={onSaveSuccessChange}
      />
    </Box>
  );
}
