import { Button, Card, Stack, TextField } from "@mui/material";

const TIME_RANGES = [
  "Last hour",
  "Last 24 hours",
  "Today",
  "Yesterday",
  "Last 7 days",
  "Last 30 days",
  "This month",
  "Custom",
] as const;

type TimeRange = (typeof TIME_RANGES)[number];

function TimeRangePicker({
  range,
  onRangeChange,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange,
  options = TIME_RANGES,
}: {
  range: string;
  onRangeChange?: (range: string) => void;
  customFrom: string;
  customTo: string;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
  options?: readonly TimeRange[];
}) {
  const showButtons = options.length !== 1 || options[0] !== "Custom";

  const customFields = (
    <Stack
      direction={showButtons ? "row" : "column"}
      spacing={1.5}
      sx={{ flexWrap: "wrap", gap: 1.5, mt: showButtons ? 1.5 : 0 }}
    >
      <TextField
        type="date"
        size="small"
        label="From"
        fullWidth={!showButtons}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { max: customTo || undefined },
        }}
        value={customFrom}
        onChange={(e) => onCustomFromChange(e.target.value)}
      />
      <TextField
        type="date"
        size="small"
        label="To"
        fullWidth={!showButtons}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { min: customFrom || undefined },
        }}
        value={customTo}
        onChange={(e) => onCustomToChange(e.target.value)}
      />
    </Stack>
  );

  if (!showButtons) return customFields;

  return (
    <Card
      sx={{
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        p: 2,
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", gap: 1.5 }}>
        {options.map((option) => (
          <Button
            key={option}
            size="small"
            onClick={() => onRangeChange?.(option)}
            variant={range === option ? "contained" : "outlined"}
            sx={{ fontWeight: 600, textTransform: "none" }}
          >
            {option}
          </Button>
        ))}
      </Stack>

      {range === "Custom" && customFields}
    </Card>
  );
}

export default TimeRangePicker;
