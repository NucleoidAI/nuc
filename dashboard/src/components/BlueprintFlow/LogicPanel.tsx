import BoltIcon from "@mui/icons-material/Bolt";
import CloseIcon from "@mui/icons-material/Close";
import { LOGIC_ACCENT } from "./LogicNode";
import type { LogicRule } from "./BlueprintFlow.types";

import { Box, IconButton, Typography } from "@mui/material";

const LogicPanel = ({
  nodeLabel,
  logics,
  onClose,
}: {
  nodeLabel?: string;
  logics: LogicRule[];
  onClose: () => void;
}) => (
  <Box
    sx={{
      position: "absolute",
      top: 16,
      right: 16,
      width: 360,
      maxHeight: "calc(100% - 120px)",
      display: "flex",
      flexDirection: "column",
      bgcolor: "#1B1E25",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: "12px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
      zIndex: 10,
      overflow: "hidden",
    }}
  >
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 2,
        py: 1.5,
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <BoltIcon sx={{ color: LOGIC_ACCENT, fontSize: 20 }} />
      <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 14 }}>
        Logics
      </Typography>
      <IconButton
        size="small"
        onClick={onClose}
        aria-label="Close logic details"
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>

    <Box sx={{ overflowY: "auto" }}>
      {logics.map((logic) => (
        <Box
          key={logic.id}
          sx={{
            display: "flex",
            gap: 1.5,
            px: 2,
            py: 1.5,
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            "&:last-of-type": { borderBottom: "none" },
          }}
        >
          <Box
            sx={{
              width: 10,
              height: 10,
              mt: "3px",
              flexShrink: 0,
              borderRadius: "50%",
              border: `2px solid ${LOGIC_ACCENT}`,
            }}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: LOGIC_ACCENT,
                mb: 0.5,
              }}
            >
              Logic · Before {nodeLabel}
            </Typography>
            <Typography
              sx={{
                fontFamily: "monospace",
                fontSize: 13,
                fontWeight: 700,
                color: "#F3F4F6",
              }}
            >
              {logic.name}
            </Typography>
            {logic.description && (
              <Typography sx={{ fontSize: 12, color: "#A1A1AA", mt: 0.5 }}>
                {logic.description}
              </Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  </Box>
);

export default LogicPanel;
