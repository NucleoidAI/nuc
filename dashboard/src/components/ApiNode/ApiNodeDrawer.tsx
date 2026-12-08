import ApiFieldList from "./ApiFieldList";
import { DrawerLayout } from "@canmingir/link/layouts";
import EndpointCard from "./EndpointCard";
import config from "../../../config";

import {
  API_TIMEOUT_DEFAULT,
  API_TIMEOUT_MAX,
  type ApiField,
  apiFieldErrors,
  curlCommand,
  sampleBody,
} from "./apiNodes";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";

type ScheduleFrequency = "DAILY" | "WEEKLY" | "MONTHLY";

type ApiNodeProperties = {
  label?: string;
  fields?: ApiField[];
  strict?: boolean;
  timeout?: number;
  schedule?: {
    enabled: boolean;
    frequency?: ScheduleFrequency;
    time?: string;
    timezone?: string;
    dayOfWeek?: number;
    dayOfMonth?: number;
  };
};

const WEEKDAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

function getTimezones(): string[] {
  const intl = Intl as { supportedValuesOf?: (key: string) => string[] };

  if (typeof intl.supportedValuesOf === "function") {
    try {
      return intl.supportedValuesOf("timeZone");
    } catch {
      // fall through to default timezone
    }
  }

  return [Intl.DateTimeFormat().resolvedOptions().timeZone];
}

export default function ApiNodeDrawer({
  open,
  node,
  blueprintId,
  json = false,
  onClose,
  onSave,
}: {
  open: boolean;
  node?: {
    id: string;
    nodeType: string;
    raw?: { properties?: ApiNodeProperties };
  };
  blueprintId?: string;
  json?: boolean;
  onClose: () => void;
  onSave: (properties: ApiNodeProperties) => void;
}) {
  const isStart = node?.nodeType === "START";
  const [label, setLabel] = useState("");
  const [fields, setFields] = useState<ApiField[]>([]);
  const [strict, setStrict] = useState(false);
  const [timeoutDraft, setTimeoutDraft] = useState(String(API_TIMEOUT_DEFAULT));
  const [activeTab, setActiveTab] = useState<
    "node" | "fields" | "settings" | "schedule"
  >("node");

  const defaultTimezone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    []
  );
  const timezones = useMemo(() => getTimezones(), []);
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleFrequency, setScheduleFrequency] =
    useState<ScheduleFrequency>("DAILY");
  const [scheduleTime, setScheduleTime] = useState("09:00");
  const [scheduleTimezone, setScheduleTimezone] = useState(defaultTimezone);
  const [scheduleDayOfWeek, setScheduleDayOfWeek] = useState(1);
  const [scheduleDayOfMonth, setScheduleDayOfMonth] = useState(1);

  useEffect(() => {
    if (!open || !node) return;
    const properties = node.raw?.properties ?? {};
    setLabel(properties.label ?? "");
    setFields(properties.fields ?? []);
    setStrict(Boolean(properties.strict));
    setTimeoutDraft(String(properties.timeout ?? API_TIMEOUT_DEFAULT));
    setActiveTab("node");

    const schedule = properties.schedule;
    setScheduleEnabled(Boolean(schedule?.enabled));
    setScheduleFrequency(schedule?.frequency ?? "DAILY");
    setScheduleTime(schedule?.time ?? "09:00");
    setScheduleTimezone(schedule?.timezone ?? defaultTimezone);
    setScheduleDayOfWeek(schedule?.dayOfWeek ?? 1);
    setScheduleDayOfMonth(schedule?.dayOfMonth ?? 1);
  }, [open, node, defaultTimezone]);

  const timeoutValue = Number(timeoutDraft);
  const timeoutInvalid =
    !json &&
    (!Number.isInteger(timeoutValue) ||
      timeoutValue < 1 ||
      timeoutValue > API_TIMEOUT_MAX);
  const errors = apiFieldErrors(fields);
  const endpoint = `${config.api}/execute/${blueprintId ?? ":blueprintId"}`;
  const selectMenuProps = {
    sx: { zIndex: (theme) => theme.zIndex.modal + 3 },
  };

  return (
    <DrawerLayout
      open={open}
      onClose={onClose}
      mode="narrow"
      sx={{ zIndex: (theme) => theme.zIndex.modal + 2 }}
      title={
        <Typography variant="h6">
          {isStart
            ? json
              ? "Input Schema"
              : "Request Schema"
            : "Response Schema"}
        </Typography>
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <Tabs
          value={activeTab}
          onChange={(_, value) => setActiveTab(value)}
          sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
        >
          <Tab label="Node" value="node" />
          <Tab
            label={`Fields (${fields.length})`}
            value="fields"
            sx={errors.length ? { color: "warning.main" } : undefined}
          />
          {isStart && (
            <Tab
              label="Settings"
              value="settings"
              sx={timeoutInvalid ? { color: "warning.main" } : undefined}
            />
          )}
          {isStart && <Tab label="Schedule" value="schedule" />}
        </Tabs>

        <Box sx={{ flex: 1, overflowY: "auto", pb: 2 }}>
          <Box sx={{ display: activeTab === "node" ? "block" : "none" }}>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                size="small"
                label="Label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                fullWidth
              />
              {isStart && json ? (
                <Box>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 1.5 }}
                  >
                    The task starts with this JSON payload. Nodes read each
                    field as <code>session_variables.&lt;field&gt;</code> or
                    through the Input connections.
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mb: 0.75 }}
                  >
                    Example payload
                  </Typography>
                  <Box
                    component="pre"
                    sx={{
                      m: 0,
                      p: 1.25,
                      borderRadius: 1.5,
                      border: 1,
                      borderColor: "divider",
                      fontFamily: "monospace",
                      fontSize: 12,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {JSON.stringify(sampleBody(fields), null, 2)}
                  </Box>
                </Box>
              ) : isStart ? (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mb: 0.75 }}
                  >
                    Endpoint
                  </Typography>
                  <EndpointCard
                    endpoint={endpoint}
                    curl={curlCommand(endpoint, fields)}
                  />
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Fill each response field from the flow with parameter
                  connections, the same way tool inputs are bound.
                </Typography>
              )}
            </Stack>
          </Box>

          <Box sx={{ display: activeTab === "fields" ? "block" : "none" }}>
            <Stack spacing={2}>
              <ApiFieldList fields={fields} onChange={setFields} />
              {errors.length > 0 && (
                <Alert severity="warning">
                  {errors.map((error) => (
                    <div key={error}>{error}</div>
                  ))}
                </Alert>
              )}
            </Stack>
          </Box>

          {isStart && (
            <Box sx={{ display: activeTab === "settings" ? "block" : "none" }}>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Box>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={strict}
                        onChange={(event) => setStrict(event.target.checked)}
                      />
                    }
                    label="Reject unknown fields"
                  />
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block" }}
                  >
                    {strict
                      ? "Requests with fields that are not in the schema fail with 400."
                      : json
                      ? "Fields that are not in the schema are kept as session variables."
                      : "Fields that are not in the schema are dropped before the task starts."}
                  </Typography>
                </Box>
                {!json && (
                  <TextField
                    size="small"
                    type="number"
                    label="Timeout (seconds)"
                    value={timeoutDraft}
                    onChange={(event) => setTimeoutDraft(event.target.value)}
                    error={timeoutInvalid}
                    helperText={
                      timeoutInvalid
                        ? `Enter a whole number between 1 and ${API_TIMEOUT_MAX}`
                        : "The request returns 504 if the task is still running after this."
                    }
                    inputProps={{ min: 1, max: API_TIMEOUT_MAX, step: 1 }}
                  />
                )}
              </Stack>
            </Box>
          )}

          {isStart && (
            <Box sx={{ display: activeTab === "schedule" ? "block" : "none" }}>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={scheduleEnabled}
                      onChange={(event) =>
                        setScheduleEnabled(event.target.checked)
                      }
                    />
                  }
                  label="Run on a schedule"
                />
                {scheduleEnabled && (
                  <>
                    <TextField
                      select
                      size="small"
                      label="Frequency"
                      value={scheduleFrequency}
                      onChange={(event) =>
                        setScheduleFrequency(
                          event.target.value as ScheduleFrequency
                        )
                      }
                      fullWidth
                      SelectProps={{ MenuProps: selectMenuProps }}
                    >
                      <MenuItem value="DAILY">Daily</MenuItem>
                      <MenuItem value="WEEKLY">Weekly</MenuItem>
                      <MenuItem value="MONTHLY">Monthly</MenuItem>
                    </TextField>

                    {scheduleFrequency === "WEEKLY" && (
                      <TextField
                        select
                        size="small"
                        label="Day of week"
                        value={scheduleDayOfWeek}
                        onChange={(event) =>
                          setScheduleDayOfWeek(Number(event.target.value))
                        }
                        fullWidth
                        SelectProps={{ MenuProps: selectMenuProps }}
                      >
                        {WEEKDAYS.map((day) => (
                          <MenuItem key={day.value} value={day.value}>
                            {day.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {scheduleFrequency === "MONTHLY" && (
                      <TextField
                        select
                        size="small"
                        label="Day of month"
                        value={scheduleDayOfMonth}
                        onChange={(event) =>
                          setScheduleDayOfMonth(Number(event.target.value))
                        }
                        fullWidth
                        SelectProps={{ MenuProps: selectMenuProps }}
                      >
                        {Array.from(
                          { length: 31 },
                          (_, index) => index + 1
                        ).map((day) => (
                          <MenuItem key={day} value={day}>
                            {day}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    <TextField
                      size="small"
                      type="time"
                      label="Time"
                      value={scheduleTime}
                      onChange={(event) => setScheduleTime(event.target.value)}
                      InputLabelProps={{ shrink: true }}
                      fullWidth
                    />

                    <TextField
                      select
                      size="small"
                      label="Time zone"
                      value={scheduleTimezone}
                      onChange={(event) =>
                        setScheduleTimezone(event.target.value)
                      }
                      fullWidth
                      SelectProps={{
                        MenuProps: {
                          ...selectMenuProps,
                          PaperProps: { sx: { maxHeight: 320 } },
                        },
                      }}
                    >
                      {timezones.map((timezone) => (
                        <MenuItem key={timezone} value={timezone}>
                          {timezone}
                        </MenuItem>
                      ))}
                    </TextField>

                    <Typography variant="caption" color="text.secondary">
                      Each scheduled execution creates a new task, visible in
                      Tasks.
                    </Typography>
                  </>
                )}
              </Stack>
            </Box>
          )}
        </Box>

        <Box sx={{ pt: 2, borderTop: 1, borderColor: "divider" }}>
          <Button
            size="large"
            variant="contained"
            fullWidth
            disabled={
              !label ||
              errors.length > 0 ||
              (isStart && timeoutInvalid) ||
              (isStart && scheduleEnabled && !scheduleTime)
            }
            onClick={() => {
              const schedule: {
                enabled: boolean;
                frequency?: ScheduleFrequency;
                time?: string;
                timezone?: string;
                dayOfWeek?: number;
                dayOfMonth?: number;
              } = scheduleEnabled
                ? {
                    enabled: true,
                    frequency: scheduleFrequency,
                    time: scheduleTime,
                    timezone: scheduleTimezone,
                    ...(scheduleFrequency === "WEEKLY"
                      ? { dayOfWeek: scheduleDayOfWeek }
                      : {}),
                    ...(scheduleFrequency === "MONTHLY"
                      ? { dayOfMonth: scheduleDayOfMonth }
                      : {}),
                  }
                : { enabled: false };

              onSave(
                isStart
                  ? json
                    ? { label, fields, strict, schedule }
                    : { label, fields, strict, timeout: timeoutValue, schedule }
                  : { label, fields }
              );
            }}
          >
            Save Schema
          </Button>
        </Box>
      </Box>
    </DrawerLayout>
  );
}
