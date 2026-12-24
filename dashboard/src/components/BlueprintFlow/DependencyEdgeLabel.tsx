import { Box, Tooltip } from "@mui/material";

type DependencyEdgeLabelProps = {
  label: string;
  title: string;
  nodeIds: string[];
  onHighlight?: (nodeIds: string[]) => void;
};

export default function DependencyEdgeLabel({
  label,
  title,
  nodeIds,
  onHighlight,
}: DependencyEdgeLabelProps) {
  return (
    <Tooltip title={title} arrow>
      <Box
        component="span"
        onMouseEnter={() => onHighlight?.(nodeIds)}
        onMouseLeave={() => onHighlight?.([])}
        sx={{
          display: "block",
          boxSizing: "border-box",
          maxWidth: 115,
          mx: -1,
          my: -0.5,
          px: 1,
          py: 0.5,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          pointerEvents: "auto",
          cursor: "default",
        }}
      >
        {label}
      </Box>
    </Tooltip>
  );
}
