import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type {
  Environment,
  EnvironmentInput,
} from "../../hooks/useEnvironments";
import { useRef, useState } from "react";

const EMPTY = "empty";

export default function NewEnvironmentDialog({
  open,
  environments,
  onClose,
  onCreate,
}: {
  open: boolean;
  environments: Environment[];
  onClose: () => void;
  onCreate: (input: EnvironmentInput) => Promise<string | null>;
}) {
  const [name, setName] = useState("");
  const [sourceId, setSourceId] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const source = environments.find(({ id }) => id === sourceId);
  const hasSecrets = Boolean(source?.variables.some(({ secret }) => secret));

  const close = () => {
    setName("");
    setSourceId(EMPTY);
    setError(null);
    onClose();
  };

  const create = async () => {
    setSaving(true);
    const failure = await onCreate({
      name: name.trim(),
      variables: (source?.variables ?? []).map(
        ({ key, value, secret, serverId }) => ({
          key,
          secret,
          serverId,
          value: secret ? "" : value,
        })
      ),
    });
    setSaving(false);

    if (failure) {
      setError(failure);
      return;
    }

    close();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: { sx: { borderRadius: 2, height: "auto" } },
        transition: { onEntered: () => nameRef.current?.focus() },
      }}
    >
      <DialogTitle>New environment</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            inputRef={nameRef}
            size="small"
            label="Name"
            placeholder="production"
            value={name}
            error={Boolean(error)}
            helperText={error ?? " "}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && name.trim()) void create();
            }}
          />
          <TextField
            select
            size="small"
            label="Start from"
            value={sourceId}
            onChange={(event) => setSourceId(event.target.value)}
          >
            <MenuItem value={EMPTY}>No variables</MenuItem>
            {environments.map(({ id, name: environmentName }) => (
              <MenuItem key={id} value={id}>
                Copy keys from {environmentName}
              </MenuItem>
            ))}
          </TextField>
          {hasSecrets && (
            <Typography variant="caption" color="text.secondary">
              Secret values are not copied. Fill them in after the environment
              is created.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!name.trim() || saving}
          onClick={create}
        >
          Create environment
        </Button>
      </DialogActions>
    </Dialog>
  );
}
