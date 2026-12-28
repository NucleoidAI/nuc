import { Iconify } from "@canmingir/link/platform/components";

import { Box, Tooltip } from "@mui/material";

type DependencyEdgeLabelProps = {
  count: number;
  title: string;
  nodeIds: string[];
  isBroken: boolean;
  onHighlight?: (nodeIds: string[]) => void;
};

export default function DependencyEdgeLabel({
  count,
  title,
  nodeIds,
  isBroken,
  onHighlight,
}: DependencyEdgeLabelProps) {
  return (
    <Tooltip title={title} arrow>
      <Box
        component="span"
        tabIndex={0}
        role="img"
        aria-label={title}
        onMouseEnter={() => onHighlight?.(nodeIds)}
        onMouseLeave={() => onHighlight?.([])}
        onFocus={() => onHighlight?.(nodeIds)}
        onBlur={() => onHighlight?.([])}
        sx={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          mx: -1,
          my: -0.5,
          px: 0.75,
          py: 0.5,
          pointerEvents: "auto",
          cursor: "default",
          "&::before, &::after": {
            content: '""',
            position: "absolute",
            top: "50%",
            width: 3,
            height: 6,
            transform: "translateY(-50%)",
            backgroundColor: "background.default",
            pointerEvents: "none",
          },
          "&::before": { right: "calc(100% + 1px)" },
          "&::after": { left: "calc(100% + 1px)" },
        }}
      >
        <Iconify
          icon={isBroken ? "mdi:link-variant-off" : "mdi:link-variant"}
          width={28}
          height={28}
        />
        {count > 1 && count}
      </Box>
    </Tooltip>
  );
}
