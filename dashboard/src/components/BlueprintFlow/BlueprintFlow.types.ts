import { DefinitionGraph } from "./helper";
import type { ParameterBinding } from "./NodeConnectionOverlay";
import type { ValidationError } from "./Validation/validation";

export type SavedNode = DefinitionGraph["nodes"][string]["raw"];

export interface BaselineNodes {
  blueprintId: string;
  nodes: SavedNode[];
}

export interface LogicRule {
  id: string;
  name: string;
  description: string | null;
  code: string;
}

export interface BlueprintFlowProps {
  graphData: DefinitionGraph;
  enrichedGraphData: DefinitionGraph;
  drawerOpen: boolean;
  readOnly?: boolean;
  hasLocalChanges: boolean;
  hasDifferences: boolean;
  validationErrors: ValidationError[];
  showDiffPanel: boolean;
  showValidationErrors: boolean;
  saveSuccess: boolean;
  baselineNodes: BaselineNodes["nodes"];
  onFlowChange: (graph: DefinitionGraph) => void;
  onAddNodeClick: (node: { id: string }) => void;
  onEditNodeClick: (node: { id: string }) => void;
  onPinNodeClick?: (node: { id: string }) => void;
  onSwapBranchClick: (node: { id: string }) => void;
  onDeleteNodeClick: (node: { id: string }) => void;
  onSave: () => void;
  onShowDiff: () => void;
  onCloseDiff: () => void;
  onShowValidationErrors: (value: boolean) => void;
  onSaveSuccessChange: (value: boolean) => void;
  isSuperviseFlow?: boolean;
  isSubmitting?: boolean;
  showConnections?: boolean;
  showLogicChecks?: boolean;
  logicRules?: LogicRule[];
  onConnectParameter?: (binding: ParameterBinding) => void;
  onDisconnectParameter?: (targetNodeId: string, targetField: string) => void;
  onConnectNode?: (sourceNodeId: string, targetNodeId: string) => void;
  onOverrideParameter?: (nodeId: string, field: string, value: unknown) => void;
  onToggleForceNode?: (node: { id: string }) => void;
  liteMode?: boolean;
  selectedNodeId?: string | null;
}
