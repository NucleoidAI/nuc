import type { EnvironmentVariable } from "../../hooks/useEnvironments";
import { Icon } from "@iconify/react";
import type { MCPServer } from "../../hooks/useMCPServers";
import { hasMissingRequired } from "./variables";

import {
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";

const FALLBACK_ICON = "mdi:server-network";

type Scope = { id?: string; label: string; icon: string };

function scopesOf({
  servers,
  variables,
}: {
  servers: MCPServer[];
  variables: EnvironmentVariable[];
}): Scope[] {
  const iconsById = new Map(servers.map(({ id, icon }) => [id, icon]));
  const serverIds = new Set([
    ...iconsById.keys(),
    ...variables.flatMap(({ serverId }) => (serverId ? [serverId] : [])),
  ]);

  return [
    { label: "Shared", icon: "mdi:share-variant-outline" },
    ...Array.from(serverIds)
      .sort((left, right) => left.localeCompare(right))
      .map((id) => ({
        id,
        label: id,
        icon: iconsById.get(id) ?? FALLBACK_ICON,
      })),
  ];
}

export default function ServerList({
  servers,
  variables,
  invalidServerIds,
  selectedId,
  onSelect,
}: {
  servers: MCPServer[];
  variables: EnvironmentVariable[];
  invalidServerIds: Set<string | undefined>;
  selectedId?: string;
  onSelect: (serverId?: string) => void;
}) {
  const missingServerIds = new Set<string | undefined>(
    servers
      .filter((server) => hasMissingRequired({ variables, server }))
      .map(({ id }) => id)
  );

  return (
    <List
      dense
      aria-label="MCP servers"
      sx={{
        width: { xs: "100%", md: 220 },
        maxHeight: { xs: 200, md: 480 },
        flexShrink: 0,
        overflowY: "auto",
        borderRight: { md: 1 },
        borderBottom: { xs: 1, md: 0 },
        borderColor: "divider",
      }}
    >
      {scopesOf({ servers, variables }).map(({ id, label, icon }) => {
        const count = variables.filter(
          ({ serverId }) => serverId === id
        ).length;

        return (
          <ListItemButton
            key={id ?? ""}
            selected={id === selectedId}
            aria-current={id === selectedId}
            onClick={() => onSelect(id)}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>
              <Icon icon={icon} width="18" height="18" />
            </ListItemIcon>
            <ListItemText
              primary={label}
              slotProps={{ primary: { noWrap: true } }}
            />
            {missingServerIds.has(id) && (
              <Tooltip title="A required variable has no value">
                <Typography
                  component="span"
                  color="warning.main"
                  sx={{ display: "flex", mr: 0.5 }}
                >
                  <Icon icon="mdi:alert-outline" width="16" height="16" />
                </Typography>
              </Tooltip>
            )}
            {count > 0 && (
              <Typography
                variant="caption"
                color={invalidServerIds.has(id) ? "error" : "text.secondary"}
              >
                {count}
              </Typography>
            )}
          </ListItemButton>
        );
      })}
    </List>
  );
}
