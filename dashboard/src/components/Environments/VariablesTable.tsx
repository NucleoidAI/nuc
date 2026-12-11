import { Icon } from "@iconify/react";

import {
  Box,
  Button,
  ButtonBase,
  IconButton,
  InputBase,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import type {
  Environment,
  EnvironmentVariable,
} from "../../hooks/useEnvironments";
import {
  filledVariablesOf,
  isSameVariables,
  keyErrorOf,
  referenceOf,
} from "./variables";
import { useEffect, useState } from "react";

const MONO = "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace";

const cellInputSx = {
  width: "100%",
  fontFamily: MONO,
  fontSize: 13,
  "& input": { fontFamily: MONO },
  px: 1,
  py: 0.5,
  borderRadius: 1,
  border: 1,
  borderColor: "transparent",
  "&:hover": { borderColor: "divider" },
  "&.Mui-focused": { borderColor: "primary.main", bgcolor: "action.hover" },
  "&.Mui-error": { borderColor: "error.main" },
};

function valuePlaceholderOf({ secret, value, hasValue }: EnvironmentVariable) {
  if (!secret || value !== null) return "value";
  if (hasValue === false) return "Not set, type a value";
  return "Saved secret, type to replace";
}

function CopyReferenceButton({ variableKey }: { variableKey: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(referenceOf(variableKey));
    setCopied(true);
  };

  return (
    <Tooltip title={copied ? "Copied" : `Copy ${referenceOf(variableKey)}`}>
      <span>
        <IconButton
          size="small"
          aria-label={`Copy reference to ${variableKey}`}
          disabled={!variableKey}
          onClick={copy}
        >
          <Icon
            icon={copied ? "mdi:check" : "mdi:content-copy"}
            width="16"
            height="16"
          />
        </IconButton>
      </span>
    </Tooltip>
  );
}

function EmptyVariables({
  environmentName,
  onAdd,
}: {
  environmentName: string;
  onAdd: () => void;
}) {
  return (
    <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}>
      <Box sx={{ color: "text.disabled" }}>
        <Icon icon="mdi:variable" width="40" height="40" />
      </Box>
      <Typography variant="subtitle1">
        No variables in {environmentName} yet
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ maxWidth: 380, textAlign: "center" }}
      >
        Add base URLs, tokens and IDs here once. Blueprint nodes and MCP servers
        in this team can then read them.
      </Typography>
      <Button
        variant="contained"
        startIcon={<Icon icon="mdi:plus" width="20" height="20" />}
        onClick={onAdd}
      >
        Add variable
      </Button>
    </Stack>
  );
}

export default function VariablesTable({
  environment,
  search,
  onSave,
}: {
  environment: Environment;
  search: string;
  onSave: (variables: EnvironmentVariable[]) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState(environment.variables);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const filled = filledVariablesOf(draft);
  const isDirty = !isSameVariables(filled, environment.variables);
  const hasError = draft.some((_, index) => keyErrorOf(draft, index) !== "");
  const query = search.trim().toLowerCase();

  const rows = draft
    .map((variable, index) => ({ variable, index }))
    .filter(
      ({ variable }) => !query || variable.key.toLowerCase().includes(query)
    );

  const change = (index: number, next: Partial<EnvironmentVariable>) =>
    setDraft((previous) =>
      previous.map((variable, current) =>
        current === index ? { ...variable, ...next } : variable
      )
    );

  const add = () => {
    setFocusIndex(draft.length);
    setDraft((previous) => [
      ...previous,
      { key: "", value: "", secret: false },
    ]);
  };

  const removeAt = (index: number) =>
    setDraft((previous) => previous.filter((_, current) => current !== index));

  const toggleSecret = (index: number) => {
    const { secret, value } = draft[index];
    change(index, { secret: !secret, value: value ?? "" });
  };

  const save = async () => {
    setSaving(true);
    await onSave(filled);
    setSaving(false);
  };

  if (!draft.length && !isDirty) {
    return <EmptyVariables environmentName={environment.name} onAdd={add} />;
  }

  return (
    <Box>
      <Table size="small" sx={{ tableLayout: "fixed" }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: "34%" }}>Key</TableCell>
            <TableCell>Value</TableCell>
            <TableCell sx={{ width: 132 }} align="right" />
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ variable, index }) => {
            const keyError = keyErrorOf(draft, index);
            const isStoredSecret = variable.secret && variable.value === null;
            const isUnsetSecret = isStoredSecret && variable.hasValue === false;

            return (
              <TableRow key={index} hover>
                <TableCell sx={{ py: 0.5 }}>
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <Tooltip
                      title={keyError}
                      open={keyError ? undefined : false}
                    >
                      <InputBase
                        autoFocus={focusIndex === index}
                        value={variable.key}
                        placeholder="KEY_NAME"
                        error={Boolean(keyError) && variable.key !== ""}
                        onChange={(event) =>
                          change(index, { key: event.target.value })
                        }
                        inputProps={{
                          spellCheck: false,
                          "aria-label": "Variable key",
                        }}
                        sx={{ ...cellInputSx, fontWeight: 600 }}
                      />
                    </Tooltip>
                  </Stack>
                </TableCell>
                <TableCell sx={{ py: 0.5 }}>
                  <InputBase
                    type={variable.secret ? "password" : "text"}
                    value={variable.value ?? ""}
                    placeholder={valuePlaceholderOf(variable)}
                    onChange={(event) =>
                      change(index, { value: event.target.value })
                    }
                    autoComplete="off"
                    inputProps={{
                      spellCheck: false,
                      "aria-label": `Value of ${variable.key || "variable"}`,
                    }}
                    sx={{
                      ...cellInputSx,
                      ...(isUnsetSecret && {
                        "& input::placeholder": {
                          color: "warning.main",
                          opacity: 1,
                        },
                      }),
                    }}
                  />
                </TableCell>
                <TableCell align="right" sx={{ py: 0.5, whiteSpace: "nowrap" }}>
                  <Tooltip
                    title={
                      variable.secret
                        ? "Secret: hidden after saving. Click to make plain."
                        : "Plain: visible to the team. Click to make secret."
                    }
                  >
                    <IconButton
                      size="small"
                      aria-pressed={variable.secret}
                      aria-label={`Secret ${variable.key || "variable"}`}
                      onClick={() => toggleSecret(index)}
                      sx={{
                        color: variable.secret
                          ? "warning.main"
                          : "text.disabled",
                      }}
                    >
                      <Icon
                        icon={
                          variable.secret
                            ? "mdi:lock"
                            : "mdi:lock-open-variant-outline"
                        }
                        width="18"
                        height="18"
                      />
                    </IconButton>
                  </Tooltip>
                  <CopyReferenceButton variableKey={variable.key} />
                  <Tooltip title="Remove variable">
                    <IconButton
                      size="small"
                      aria-label={`Remove ${variable.key || "variable"}`}
                      onClick={() => removeAt(index)}
                    >
                      <Icon icon="mdi:delete-outline" width="18" height="18" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            );
          })}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={3} sx={{ py: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary">
                  {query
                    ? `No variables match "${search.trim()}".`
                    : "All variables removed. Save changes to apply."}
                </Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <ButtonBase
        onClick={add}
        sx={{
          width: "100%",
          justifyContent: "flex-start",
          gap: 1,
          px: 2,
          py: 1.25,
          color: "text.secondary",
          borderBottom: 1,
          borderColor: "divider",
          "&:hover": { bgcolor: "action.hover", color: "text.primary" },
          "&.Mui-focusVisible": { bgcolor: "action.hover" },
        }}
      >
        <Icon icon="mdi:plus" width="18" height="18" />
        <Typography variant="body2">Add variable</Typography>
      </ButtonBase>

      {isDirty && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            position: "sticky",
            bottom: 0,
            px: 2,
            py: 1.5,
            bgcolor: "background.paper",
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Box sx={{ display: "flex", color: "warning.main" }}>
            <Icon icon="mdi:circle-medium" width="20" />
          </Box>
          <Typography variant="body2" sx={{ flex: 1 }}>
            {hasError ? "Fix the highlighted keys to save." : "Unsaved changes"}
          </Typography>
          <Button onClick={() => setDraft(environment.variables)}>
            Discard
          </Button>
          <Button
            variant="contained"
            disabled={hasError || saving}
            onClick={save}
          >
            Save changes
          </Button>
        </Stack>
      )}
    </Box>
  );
}
