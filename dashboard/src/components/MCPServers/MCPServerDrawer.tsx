import { Icon } from "@iconify/react";
import type { MCPTool } from "../../hooks/useMCPServers";
import { Link as RouterLink } from "react-router-dom";

import {
  Alert,
  Box,
  Drawer,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";

const FALLBACK_ICON = "mdi:server-network";

function toolName(action: string) {
  const [, ...rest] = action.split(":");

  return rest.join(":") || action;
}

const MCPServerDrawer = ({
  open,
  onClose,
  serverId,
  providerName,
  icon,
  tools,
}: {
  open: boolean;
  onClose: () => void;
  serverId?: string;
  providerName?: string;
  icon?: string | null;
  tools: MCPTool[];
}) => {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      sx={{ zIndex: (theme) => theme.zIndex.modal + 3 }}
      slotProps={{ paper: { sx: { width: { xs: "100%", sm: 520 }, p: 2 } } }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
        <Icon icon={icon ?? FALLBACK_ICON} width="28" height="28" />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="h6" noWrap>
            {serverId}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {providerName}
          </Typography>
        </Box>
        <IconButton onClick={onClose} size="small">
          <Icon icon="mdi:close" width="20" height="20" />
        </IconButton>
      </Box>

      <Alert
        severity="info"
        variant="outlined"
        icon={<Icon icon="mdi:layers-outline" width="20" />}
        sx={{ mb: 2 }}
      >
        Reads its settings, such as API URLs and keys, from the environment the
        run uses. Give this server its own values on{" "}
        <Link component={RouterLink} to="/environments" onClick={onClose}>
          Environments
        </Link>
        .
      </Alert>

      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        Tools ({tools.length})
      </Typography>

      {tools.length === 0 ? (
        <Box sx={{ py: 6, textAlign: "center" }}>
          <Typography variant="body2" color="text.secondary">
            This server exposes no tools.
          </Typography>
        </Box>
      ) : (
        <List dense disablePadding>
          {tools.map((tool) => (
            <ListItem key={tool.id} alignItems="flex-start" disableGutters>
              <ListItemIcon sx={{ minWidth: 40, mt: 0.5 }}>
                <Icon
                  icon={tool.icon ?? icon ?? FALLBACK_ICON}
                  width="22"
                  height="22"
                />
              </ListItemIcon>
              <ListItemText
                primary={toolName(tool.action)}
                secondary={tool.description}
                slotProps={{
                  primary: { variant: "subtitle2" },
                  secondary: { variant: "body2" },
                }}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Drawer>
  );
};

export default MCPServerDrawer;
