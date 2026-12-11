import type { Environment } from "../../hooks/useEnvironments";
import { Icon } from "@iconify/react";

import { Box, ButtonBase, Chip, Typography } from "@mui/material";

const countChipSx = {
  bgcolor: "#1f232b",
  color: "#fff",
  fontWeight: 600,
  "&:hover": { bgcolor: "#1f232b" },
};

export default function EnvironmentStrip({
  environments,
  selectedId,
  onSelect,
}: {
  environments: Environment[];
  selectedId?: string;
  onSelect: (environmentId: string) => void;
}) {
  return (
    <Box
      role="tablist"
      aria-label="Environments"
      sx={{
        display: "flex",
        gap: 1,
        overflowX: "auto",
        pb: 1,
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {environments.map(({ id, name, isDefault, variables }) => {
        const isActive = id === selectedId;

        return (
          <ButtonBase
            key={id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(id)}
            sx={{
              flexShrink: 0,
              gap: 1,
              px: 1.5,
              py: 1,
              borderRadius: 1,
              border: 1,
              borderColor: isActive ? "background.paper" : "divider",
              bgcolor: isActive ? "action.selected" : "transparent",
              "&:hover": { bgcolor: "action.hover" },
              "&.Mui-focusVisible": {
                outline: "2px solid",
                outlineColor: "primary.main",
              },
            }}
          >
            <Icon
              icon={isDefault ? "mdi:layers-off-outline" : "mdi:layers-outline"}
              width="20"
              height="20"
            />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            <Chip label={variables.length} size="small" sx={countChipSx} />
          </ButtonBase>
        );
      })}
    </Box>
  );
}
