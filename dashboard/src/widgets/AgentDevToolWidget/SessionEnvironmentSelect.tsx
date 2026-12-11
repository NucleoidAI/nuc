import type { Environment } from "../../hooks/useEnvironments";
import { Icon } from "@iconify/react";

import { Box, MenuItem, TextField } from "@mui/material";

export default function SessionEnvironmentSelect({
  environments,
  value,
  helperText,
  onChange,
}: {
  environments: Environment[];
  value: Environment | undefined;
  helperText: string;
  onChange: (environment: Environment) => void;
}) {
  if (!value) return null;

  return (
    <Box sx={{ px: 2, pb: 1 }}>
      <TextField
        select
        fullWidth
        size="small"
        label="Environment"
        value={value.id}
        helperText={helperText}
        onChange={(event) => {
          const next = environments.find(({ id }) => id === event.target.value);
          if (next) onChange(next);
        }}
        slotProps={{
          select: {
            MenuProps: {
              sx: { zIndex: (theme) => theme.zIndex.modal + 4 },
              anchorOrigin: { vertical: "top", horizontal: "left" },
              transformOrigin: { vertical: "bottom", horizontal: "left" },
            },
          },
          input: {
            startAdornment: (
              <Box
                component="span"
                sx={{ display: "flex", mr: 1, color: "text.secondary" }}
              >
                <Icon
                  icon={
                    value.isDefault
                      ? "mdi:layers-off-outline"
                      : "mdi:layers-outline"
                  }
                  width="18"
                  height="18"
                />
              </Box>
            ),
          },
        }}
      >
        {environments.map(({ id, name }) => (
          <MenuItem key={id} value={id}>
            {name}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  );
}
