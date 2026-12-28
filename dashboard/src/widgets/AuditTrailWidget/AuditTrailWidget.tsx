import AuditTrailDateRange from "./AuditTrailDateRange";
import dayjs from "dayjs";
import useAuditLogs from "../../hooks/useAuditLogs";
import useLoading from "../../hooks/useLoading";

import {
  ACTION_GROUPS,
  ACTION_LABELS,
  CATEGORIES,
  ENVIRONMENTS,
} from "./auditTrailData";
import {
  Box,
  Button,
  Card,
  Collapse,
  IconButton,
  InputAdornment,
  ListSubheader,
  MenuItem,
  Pagination,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Fragment, useEffect, useState } from "react";
import { Iconify, Scrollbar } from "@canmingir/link/platform/components";

const EMPTY_VALUE = "—";
const PAGE_SIZE = 10;
const COLUMN_COUNT = 6;
const SEARCH_DELAY = 300;
const CELL_PADDING = { px: { xs: 1, md: 2 } };
const MENU_PROPS = {
  disableScrollLock: true,
  anchorOrigin: { vertical: "bottom", horizontal: "left" },
  transformOrigin: { vertical: "top", horizontal: "left" },
  MenuListProps: { sx: { py: 0.5 } },
  PaperProps: {
    sx: {
      maxHeight: 400,
      "& .MuiMenuItem-root": {
        py: 0.5,
        minHeight: "auto",
      },
      "& .MuiListSubheader-root": {
        lineHeight: "28px",
      },
    },
  },
} as const;

function formatTimestamp(value: string) {
  const date = new Date(value);
  const datePart = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = date.toLocaleTimeString("en-GB", { hour12: false });
  return `${datePart} ${timePart}`;
}

function ColumnWidths() {
  return (
    <colgroup>
      <col style={{ width: "16%" }} />
      <col style={{ width: "18%" }} />
      <col style={{ width: "13%" }} />
      <col />
      <col style={{ width: "12%" }} />
      <col style={{ width: 56 }} />
    </colgroup>
  );
}

function DetailItem({ label, value }: { label: string; value: string | null }) {
  return (
    <Box>
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", display: "block" }}
      >
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ color: value ? "text.primary" : "text.disabled" }}
      >
        {value ?? EMPTY_VALUE}
      </Typography>
    </Box>
  );
}

function AuditTrailWidget() {
  const [openLogId, setOpenLogId] = useState<string | null>(null);
  const [actorSearch, setActorSearch] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [environment, setEnvironment] = useState("");
  const [dateFrom, setDateFrom] = useState(
    dayjs().subtract(7, "day").format("YYYY-MM-DD")
  );
  const [dateTo, setDateTo] = useState(dayjs().format("YYYY-MM-DD"));
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setActorFilter(actorSearch.trim());
      setPage(1);
    }, SEARCH_DELAY);

    return () => clearTimeout(timer);
  }, [actorSearch]);

  const { auditLogs, total, loading, error, fetch } = useAuditLogs({
    from: dayjs(dateFrom).startOf("day").toISOString(),
    to: dayjs(dateTo).endOf("day").toISOString(),
    actor: actorFilter,
    category,
    action,
    environment,
    page,
    limit: PAGE_SIZE,
  });
  const isLoading = useLoading(loading);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const visibleActionGroups = category
    ? ACTION_GROUPS.filter((group) => group.category === category)
    : ACTION_GROUPS;

  const toggleLog = (logId: string) => {
    setOpenLogId((current) => (current === logId ? null : logId));
  };

  const handleCategoryChange = (value: string) => {
    setCategory(value);
    setAction("");
    setPage(1);
  };

  const handleActionChange = (value: string) => {
    setAction(value);
    setPage(1);
  };

  const handleEnvironmentChange = (value: string) => {
    setEnvironment(value);
    setPage(1);
  };

  const handleDateChange = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    setPage(1);
  };

  return (
    <Box
      sx={{
        height: "calc(100vh - 220px)",
        minHeight: 360,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ mb: 2, flexWrap: "wrap", flexShrink: 0 }}
      >
        <TextField
          size="small"
          placeholder="Search by actor"
          value={actorSearch}
          onChange={(e) => setActorSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="eva:search-fill" width={18} />
              </InputAdornment>
            ),
          }}
          sx={{ width: 240 }}
        />
        <Select
          size="small"
          displayEmpty
          value={category}
          onChange={(e) => handleCategoryChange(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ width: 180 }}
        >
          <MenuItem value="">All categories</MenuItem>
          {CATEGORIES.map((item) => (
            <MenuItem key={item} value={item}>
              {item}
            </MenuItem>
          ))}
        </Select>
        <Select
          size="small"
          displayEmpty
          value={action}
          onChange={(e) => handleActionChange(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ width: 220 }}
        >
          <MenuItem value="">All actions</MenuItem>
          {visibleActionGroups.flatMap((group) => [
            <ListSubheader key={group.category}>
              {group.category}
            </ListSubheader>,
            ...group.actions.map((item) => (
              <MenuItem key={item.value} value={item.value}>
                {item.label}
              </MenuItem>
            )),
          ])}
        </Select>
        <Select
          size="small"
          displayEmpty
          value={environment}
          onChange={(e) => handleEnvironmentChange(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ width: 180 }}
        >
          <MenuItem value="">All environments</MenuItem>
          {ENVIRONMENTS.map((item) => (
            <MenuItem key={item} value={item}>
              {item}
            </MenuItem>
          ))}
        </Select>
        <AuditTrailDateRange
          from={dateFrom}
          to={dateTo}
          onChange={handleDateChange}
        />
      </Stack>

      <Card
        sx={{
          borderRadius: 0.5,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <TableContainer
          sx={{
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
            <Table
              stickyHeader
              sx={{
                tableLayout: "fixed",
                "& .MuiTableCell-body": {
                  fontSize: 13,
                  overflowWrap: "break-word",
                },
              }}
            >
              <ColumnWidths />
              <TableHead
                sx={{
                  "& .MuiTableCell-head": {
                    py: 1.25,
                    fontSize: 12,
                    fontWeight: 400,
                    color: "text.secondary",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    ...CELL_PADDING,
                  },
                }}
              >
                <TableRow>
                  <TableCell>
                    <Box
                      sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                    >
                      Timestamp
                      <Iconify icon="eva:arrow-downward-fill" width={14} />
                    </Box>
                  </TableCell>
                  <TableCell>Actor</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Environment</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading &&
                  [...Array(8)].map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={COLUMN_COUNT}>
                        <Skeleton variant="rounded" height={24} />
                      </TableCell>
                    </TableRow>
                  ))}
                {!isLoading && error && (
                  <TableRow>
                    <TableCell
                      colSpan={COLUMN_COUNT}
                      align="center"
                      sx={{ py: 4, color: "text.secondary" }}
                    >
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        Audit logs could not be loaded
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() => fetch()}
                      >
                        Retry
                      </Button>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && !error && auditLogs.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={COLUMN_COUNT}
                      align="center"
                      sx={{ py: 4, color: "text.secondary" }}
                    >
                      No records found
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading &&
                  !error &&
                  auditLogs.map((log) => {
                    const isOpen = openLogId === log.id;

                    return (
                      <Fragment key={log.id}>
                        <TableRow
                          hover
                          sx={{
                            "& > td": {
                              py: 1.75,
                              ...CELL_PADDING,
                              borderBottom: isOpen ? "none" : undefined,
                            },
                          }}
                        >
                          <TableCell sx={{ color: "text.secondary" }}>
                            {formatTimestamp(log.createdAt)}
                          </TableCell>
                          <TableCell
                            sx={{
                              color: log.actor
                                ? "text.primary"
                                : "text.disabled",
                            }}
                          >
                            {log.actor ?? "Unknown"}
                          </TableCell>
                          <TableCell sx={{ color: "text.secondary" }}>
                            {log.category}
                          </TableCell>
                          <TableCell>
                            {ACTION_LABELS[log.action] ?? log.action}
                          </TableCell>
                          <TableCell
                            sx={{
                              color: log.environment
                                ? "text.secondary"
                                : "text.disabled",
                            }}
                          >
                            {log.environment ?? EMPTY_VALUE}
                          </TableCell>
                          <TableCell align="right">
                            <IconButton
                              size="small"
                              onClick={() => toggleLog(log.id)}
                              sx={{ color: "text.secondary" }}
                            >
                              <Iconify
                                icon={
                                  isOpen
                                    ? "eva:arrow-ios-upward-fill"
                                    : "eva:arrow-ios-downward-fill"
                                }
                                width={16}
                              />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell
                            colSpan={COLUMN_COUNT}
                            sx={{
                              py: 0,
                              borderBottom: isOpen ? undefined : "none",
                            }}
                          >
                            <Collapse in={isOpen} timeout="auto" unmountOnExit>
                              <Box sx={{ py: 2 }}>
                                <Typography
                                  variant="caption"
                                  sx={{ color: "text.secondary" }}
                                >
                                  Audit Details
                                </Typography>
                                <Stack
                                  direction="row"
                                  spacing={4}
                                  useFlexGap
                                  sx={{ mt: 1, flexWrap: "wrap" }}
                                >
                                  {(log.details ?? []).map((detail) => (
                                    <DetailItem
                                      key={detail.label}
                                      label={detail.label}
                                      value={detail.value}
                                    />
                                  ))}
                                </Stack>
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </Fragment>
                    );
                  })}
              </TableBody>
            </Table>
          </Scrollbar>
        </TableContainer>
        {pageCount > 1 && (
          <Pagination
            count={pageCount}
            page={page}
            onChange={(_, value) => setPage(value)}
            sx={{
              mt: "auto",
              pt: 2,
              pb: 2,
              display: "flex",
              justifyContent: "center",
              flexShrink: 0,
            }}
          />
        )}
      </Card>
    </Box>
  );
}

export default AuditTrailWidget;
