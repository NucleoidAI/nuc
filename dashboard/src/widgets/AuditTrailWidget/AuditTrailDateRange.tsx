import { Iconify } from "@canmingir/link/platform/components";
import TimeRangePicker from "../../components/TimeRangePicker/TimeRangePicker";
import dayjs from "dayjs";
import { useState } from "react";

import { Button, ClickAwayListener, Paper, Popper } from "@mui/material";

type AuditTrailDateRangeProps = {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
};

function formatDate(value: string) {
  return dayjs(value).format("MMM D, YYYY");
}

function AuditTrailDateRange({ from, to, onChange }: AuditTrailDateRangeProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  return (
    <ClickAwayListener onClickAway={() => setAnchorEl(null)}>
      <div>
        <Button
          variant="outlined"
          color="inherit"
          onClick={(e) => setAnchorEl(open ? null : e.currentTarget)}
          startIcon={<Iconify icon="solar:calendar-linear" width={18} />}
          endIcon={<Iconify icon="eva:arrow-ios-downward-fill" width={18} />}
          sx={{
            height: 40,
            borderColor: "divider",
            fontWeight: 400,
            whiteSpace: "nowrap",
          }}
        >
          {formatDate(from)} – {formatDate(to)}
        </Button>
        <Popper
          open={open}
          anchorEl={anchorEl}
          placement="bottom-start"
          sx={{ zIndex: 1300 }}
        >
          <Paper
            elevation={0}
            sx={{
              width: anchorEl?.offsetWidth,
              p: 1.5,
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <TimeRangePicker
              range="Custom"
              options={["Custom"]}
              customFrom={from}
              customTo={to}
              onCustomFromChange={(value) => {
                if (value) onChange(value, to);
              }}
              onCustomToChange={(value) => {
                if (value) onChange(from, value);
              }}
            />
          </Paper>
        </Popper>
      </div>
    </ClickAwayListener>
  );
}

export default AuditTrailDateRange;
