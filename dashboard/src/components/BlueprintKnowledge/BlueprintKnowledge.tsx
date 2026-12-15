import CloseIcon from "@mui/icons-material/Close";
import Knowledge from "../../widgets/Knowledge/Knowledge";
import React from "react";

import {
  GlassCard,
  GlassCardContent,
  Iconify,
} from "@canmingir/link/platform/components";
import { IconButton, Tooltip } from "@mui/material";

const BlueprintKnowledge = ({
  setShowKnowledge,
  selectedItem,
  expanded,
  setExpanded,
  agentId,
  teamId,
  onItemAdded,
}) => {
  return (
    <GlassCard
      sx={{
        mt: -0.5,
        width: expanded ? 900 : 600,
        transition: "width 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
        maxWidth: "100%",
        height: "85vh",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <GlassCardContent>
        <Tooltip title={expanded ? "Collapse" : "Expand"} placement="bottom">
          <IconButton
            size="small"
            onClick={() => setExpanded(!expanded)}
            sx={{ position: "absolute", top: 8, right: 44, zIndex: 99 }}
          >
            <Iconify
              icon={expanded ? "mdi:arrow-collapse" : "mdi:arrow-expand"}
            />
          </IconButton>
        </Tooltip>
        <Tooltip title="Close" placement="right">
          <IconButton
            size="small"
            onClick={() => setShowKnowledge(false)}
            sx={{ position: "absolute", top: 8, right: 8, zIndex: 99 }}
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>
        <Knowledge
          agentId={selectedItem?.agentId || agentId}
          blueprintId={selectedItem?.id}
          teamId={teamId}
          onItemAdded={onItemAdded}
        />
      </GlassCardContent>
    </GlassCard>
  );
};

export default BlueprintKnowledge;
