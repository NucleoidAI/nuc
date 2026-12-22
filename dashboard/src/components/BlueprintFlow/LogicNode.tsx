import { Iconify } from "@canmingir/link/platform/components";
import React from "react";

import { Box, Typography, keyframes } from "@mui/material";

export const LOGIC_ACCENT = "#FBBF24";
export const LOGIC_DIAMOND_BOX = 64;
export const LOGIC_CAPTION_HEIGHT = 40;
const LOGIC_CAPTION_WIDTH = 210;

const logicEnter = keyframes`
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
`;

type LogicNodeData = {
  id: string;
  label?: string;
  summary?: string;
  logicCount?: number;
  targetNodeId?: string;
  [key: string]: unknown;
};

const LogicCaption = ({
  align,
  children,
}: {
  align: "top" | "bottom";
  children: React.ReactNode;
}) => (
  <Box
    sx={{
      position: "relative",
      width: LOGIC_DIAMOND_BOX,
      height: LOGIC_CAPTION_HEIGHT,
    }}
  >
    <Box
      sx={{
        position: "absolute",
        left: "50%",
        transform: "translateX(-50%)",
        width: LOGIC_CAPTION_WIDTH,
        ...(align === "top" ? { bottom: 6 } : { top: 6 }),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        pointerEvents: "none",
      }}
    >
      {children}
    </Box>
  </Box>
);

const LogicDiamond = ({ node }: { node: LogicNodeData }) => (
  <Box
    title={[node.label, node.summary].filter(Boolean).join("\n")}
    sx={{
      width: LOGIC_DIAMOND_BOX,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}
  >
    <LogicCaption align="top">
      <Typography
        sx={{
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: LOGIC_ACCENT,
          lineHeight: 1.3,
        }}
      >
        Logic
      </Typography>
      <Typography
        sx={{
          maxWidth: "100%",
          fontFamily: "monospace",
          fontSize: 12.5,
          fontWeight: 700,
          color: "#F3F4F6",
          lineHeight: 1.3,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {node.label}
      </Typography>
    </LogicCaption>

    <Box
      sx={{
        width: LOGIC_DIAMOND_BOX,
        height: LOGIC_DIAMOND_BOX,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Box
        sx={{
          width: 44,
          height: 44,
          transform: "rotate(45deg)",
          borderRadius: "8px",
          border: `2px solid ${LOGIC_ACCENT}`,
          background: "linear-gradient(135deg, #2E2A1E 0%, #15130E 100%)",
          boxShadow: `0 0 18px ${LOGIC_ACCENT}40`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Iconify
          icon="mdi:lightning-bolt"
          width={22}
          height={22}
          sx={{ color: LOGIC_ACCENT, transform: "rotate(-45deg)" }}
        />
      </Box>
    </Box>

    <LogicCaption align="bottom">
      {node.summary && (
        <Typography
          sx={{
            fontSize: 11,
            color: "#A1A1AA",
            lineHeight: 1.35,
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {node.summary}
        </Typography>
      )}
    </LogicCaption>
  </Box>
);

const LogicNode = ({
  node,
  onLogicClick,
}: {
  node: LogicNodeData;
  onLogicClick?: (targetNodeId: string) => void;
}) => {
  const targetNodeId = node.targetNodeId;
  const logicCount = node.logicCount ?? 1;
  const layerSx = {
    position: "absolute",
    top: LOGIC_CAPTION_HEIGHT + LOGIC_DIAMOND_BOX / 2,
    left: LOGIC_DIAMOND_BOX / 2,
    width: 44,
    height: 44,
    borderRadius: "8px",
    border: `2px solid ${LOGIC_ACCENT}`,
    background: "#15130E",
    pointerEvents: "none",
  } as const;

  return (
    <Box
      onClick={(e) => {
        if (!onLogicClick || !targetNodeId) return;
        e.stopPropagation();
        onLogicClick(targetNodeId);
      }}
      sx={{
        position: "relative",
        cursor: onLogicClick ? "pointer" : "default",
        animation: `${logicEnter} 0.25s ease-out`,
        transition: "filter 0.2s ease",
        "&:hover": {
          filter: "brightness(1.15)",
        },
      }}
    >
      {logicCount > 2 && (
        <Box
          sx={{
            ...layerSx,
            transform:
              "translate(calc(-50% + 10px), calc(-50% - 10px)) rotate(45deg)",
            opacity: 0.4,
          }}
        />
      )}
      {logicCount > 1 && (
        <Box
          sx={{
            ...layerSx,
            transform:
              "translate(calc(-50% + 5px), calc(-50% - 5px)) rotate(45deg)",
            opacity: 0.7,
          }}
        />
      )}
      <Box sx={{ position: "relative" }}>
        <LogicDiamond node={node} />
      </Box>
    </Box>
  );
};

export default LogicNode;
