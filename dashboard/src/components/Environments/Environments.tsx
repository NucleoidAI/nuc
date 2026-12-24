import ConfirmationDialog from "../ConfirmationDialog/ConfirmationDialog";
import type { Environment } from "../../hooks/useEnvironments";
import EnvironmentStrip from "./EnvironmentStrip";
import { Icon } from "@iconify/react";
import NewEnvironmentDialog from "./NewEnvironmentDialog";
import VariablesTable from "./VariablesTable";
import useEnvironments from "../../hooks/useEnvironments";
import useLoading from "../../hooks/useLoading";
import useMCPServers from "../../hooks/useMCPServers";
import { useState } from "react";

import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  InputAdornment,
  InputBase,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

const codeSx = { color: "text.primary", fontWeight: 600 };

function EnvironmentName({
  environment,
  onRename,
}: {
  environment: Environment;
  onRename: (name: string) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(environment.name);

  const cancel = () => {
    setName(environment.name);
    setEditing(false);
  };

  const finish = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === environment.name) {
      cancel();
      return;
    }
    setEditing(false);
    await onRename(trimmed);
  };

  if (environment.isDefault) {
    return <Typography variant="h6">{environment.name}</Typography>;
  }

  if (editing) {
    return (
      <InputBase
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") void finish();
          if (event.key === "Escape") cancel();
        }}
        inputProps={{ "aria-label": "Environment name", maxLength: 64 }}
        sx={{
          typography: "h6",
          px: 1,
          ml: -1,
          borderRadius: 1,
          border: 1,
          borderColor: "primary.main",
        }}
      />
    );
  }

  return (
    <Stack direction="row" alignItems="center" spacing={0.5}>
      <Typography variant="h6">{environment.name}</Typography>
      <Tooltip title="Rename">
        <IconButton
          size="small"
          aria-label="Rename environment"
          onClick={() => setEditing(true)}
        >
          <Icon icon="mdi:pencil-outline" width="16" height="16" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

function EnvironmentUsage({ environment }: { environment: Environment }) {
  const reference = (
    <Box component="code" sx={codeSx}>
      environment.KEY
    </Box>
  );

  if (environment.isDefault) {
    return (
      <Typography variant="body2" color="text.secondary">
        Used when a session or API call picks no environment. Blueprints read
        these as {reference}.
      </Typography>
    );
  }

  return (
    <Typography variant="body2" color="text.secondary">
      Choose it when starting a session, or call the API with{" "}
      <Box component="code" sx={codeSx}>
        ?environment={environment.name}
      </Box>
      . Blueprints read these as {reference}.
    </Typography>
  );
}

function EnvironmentsSkeleton() {
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1}>
        {[120, 140, 110].map((width) => (
          <Skeleton key={width} variant="rounded" width={width} height={42} />
        ))}
      </Stack>
      <Skeleton variant="rounded" height={320} sx={{ borderRadius: 2 }} />
    </Stack>
  );
}

export default function Environments() {
  const { environments, loading, error, create, update, remove } =
    useEnvironments();
  const isLoading = useLoading(loading);
  const { getAllServers } = useMCPServers();
  const { servers } = getAllServers();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createdName, setCreatedName] = useState<string | null>(null);
  const [serverId, setServerId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const selected =
    environments.find(({ id }) => id === selectedId) ??
    environments.find(({ name }) => name === createdName) ??
    environments.find(({ isDefault }) => isDefault) ??
    environments[0];

  const select = (environmentId: string) => {
    setSelectedId(environmentId);
    setCreatedName(null);
  };

  const createEnvironment: typeof create = async (input) => {
    const failure = await create(input);
    if (!failure) {
      setSelectedId(null);
      setCreatedName(input.name ?? null);
    }
    return failure;
  };

  const deleteSelected = async () => {
    setConfirmingDelete(false);
    if (!selected) return;
    setSelectedId(null);
    setCreatedName(null);
    await remove(selected.id);
  };

  return (
    <Box sx={{ width: "100%", px: 2, pb: 2 }}>
      <Stack spacing={2}>
        <Box sx={{ display: "flex", gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search variables..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Icon icon="mdi:magnify" width="20" height="20" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button
            variant="contained"
            sx={{ flexShrink: 0 }}
            startIcon={<Icon icon="mdi:plus" width="20" height="20" />}
            onClick={() => setCreating(true)}
          >
            New environment
          </Button>
        </Box>

        {error && <Alert severity="error">{error}</Alert>}

        {isLoading || !selected ? (
          <EnvironmentsSkeleton />
        ) : (
          <>
            <EnvironmentStrip
              environments={environments}
              selectedId={selected.id}
              onSelect={select}
            />

            <Card sx={{ overflow: "visible" }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "flex-start", sm: "center" }}
                justifyContent="space-between"
                spacing={1}
                sx={{ px: 2, pt: 2, pb: 1.5 }}
              >
                <Box>
                  <EnvironmentName
                    key={`${selected.id}:${selected.name}`}
                    environment={selected}
                    onRename={(name) => update(selected.id, { name })}
                  />
                  <EnvironmentUsage environment={selected} />
                </Box>

                {selected.isDefault ? (
                  <Tooltip title="Always present. It can't be renamed or deleted.">
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={<Icon icon="mdi:lock-outline" width="16" />}
                      label="Fallback"
                    />
                  </Tooltip>
                ) : (
                  <Tooltip title="Delete environment">
                    <IconButton
                      size="small"
                      aria-label="Delete environment"
                      onClick={() => setConfirmingDelete(true)}
                    >
                      <Icon icon="mdi:delete-outline" width="20" height="20" />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>

              <VariablesTable
                key={`${selected.id}:${JSON.stringify(selected.variables)}`}
                environment={selected}
                servers={servers}
                serverId={serverId}
                onSelectServer={setServerId}
                search={search}
                onSave={(variables) => update(selected.id, { variables })}
              />
            </Card>
          </>
        )}
      </Stack>

      <NewEnvironmentDialog
        open={creating}
        environments={environments}
        onClose={() => setCreating(false)}
        onCreate={createEnvironment}
      />

      <ConfirmationDialog
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deleteSelected}
        title={`Delete ${selected?.name ?? "environment"}?`}
        content="Its variables are removed. Sessions that chose it switch to No environment, and API calls that name it fail."
      />
    </Box>
  );
}
