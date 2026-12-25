import AuditTrailDateRange from "./AuditTrailDateRange";
import { Iconify } from "@canmingir/link/platform/components";
import dayjs from "dayjs";
import useAuditLogs from "../../hooks/useAuditLogs";
import useLoading from "../../hooks/useLoading";

import { ACTION_GROUPS, CATEGORIES, ENVIRONMENTS } from "./auditTrailData";
import {
  Box,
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
import { Fragment, useState } from "react";

const EMPTY_VALUE = "—";
const PAGE_SIZE = 15;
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

function AuditTrailWidget() {
  const { auditLogs, loading } = useAuditLogs();
  const isLoading = useLoading(loading);

  const [openLogId, setOpenLogId] = useState<string | null>(null);
  const [actorSearch, setActorSearch] = useState("");
  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [environment, setEnvironment] = useState("");
  const [dateFrom, setDateFrom] = useState(
    dayjs().subtract(7, "day").format("YYYY-MM-DD")
  );
  const [dateTo, setDateTo] = useState(dayjs().format("YYYY-MM-DD"));
  const [page, setPage] = useState(1);

  const visibleActionGroups = category
    ? ACTION_GROUPS.filter((group) => group.category === category)
    : ACTION_GROUPS;

  const fromTime = dayjs(dateFrom).startOf("day").valueOf();
  const toTime = dayjs(dateTo).endOf("day").valueOf();

  const logs = auditLogs
    .filter((log) => {
      const actorName = (log.actor ?? "Unknown").toLowerCase();
      const search = actorSearch.trim().toLowerCase();
      const time = new Date(log.createdAt).getTime();

      if (search && !actorName.includes(search)) return false;
      if (category && log.category !== category) return false;
      if (action && log.action !== action) return false;
      if (environment && log.environment !== environment) return false;
      if (time < fromTime || time > toTime) return false;
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const pageCount = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedLogs = logs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const toggleLog = (logId: string) => {
    setOpenLogId((current) => (current === logId ? null : logId));
  };

  const handleCategoryChange = (value: string) => {
    setCategory(value);
    setAction("");
  };

  const handleDateChange = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
  };

  return (
    <>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        useFlexGap
        sx={{ mb: 2, flexWrap: "wrap" }}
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
          sx={{ minWidth: 240 }}
        />
        <Select
          size="small"
          displayEmpty
          value={category}
          onChange={(e) => handleCategoryChange(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ minWidth: 180 }}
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
          onChange={(e) => setAction(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All actions</MenuItem>
          {visibleActionGroups.flatMap((group) => [
            <ListSubheader key={group.category}>
              {group.category}
            </ListSubheader>,
            ...group.actions.map((item) => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            )),
          ])}
        </Select>
        <Select
          size="small"
          displayEmpty
          value={environment}
          onChange={(e) => setEnvironment(e.target.value)}
          MenuProps={MENU_PROPS}
          sx={{ minWidth: 180 }}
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
          height: "70vh",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <TableContainer sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          <Table
            stickyHeader
            sx={{
              tableLayout: "fixed",
              "& .MuiTableCell-body": { fontSize: 13 },
            }}
          >
            <TableHead
              sx={{
                "& .MuiTableCell-head": {
                  py: 1.25,
                  fontSize: 12,
                  fontWeight: 400,
                  color: "text.secondary",
                },
              }}
            >
              <TableRow>
                <TableCell sx={{ width: "16%" }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    Timestamp
                    <Iconify icon="eva:arrow-downward-fill" width={14} />
                  </Box>
                </TableCell>
                <TableCell sx={{ width: "18%" }}>Actor</TableCell>
                <TableCell sx={{ width: "13%" }}>Category</TableCell>
                <TableCell sx={{ width: "37%" }}>Action</TableCell>
                <TableCell sx={{ width: "12%" }}>Environment</TableCell>
                <TableCell sx={{ width: "4%" }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading &&
                [...Array(8)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton variant="rounded" height={24} />
                    </TableCell>
                  </TableRow>
                ))}
              {!isLoading && logs.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    align="center"
                    sx={{ py: 4, color: "text.secondary" }}
                  >
                    No records found
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                pagedLogs.map((log) => {
                  const isOpen = openLogId === log.id;

                  return (
                    <Fragment key={log.id}>
                      <TableRow
                        hover
                        sx={{
                          "& > td": {
                            py: 1.75,
                            borderBottom: isOpen ? "none" : undefined,
                          },
                        }}
                      >
                        <TableCell sx={{ color: "text.secondary" }}>
                          {formatTimestamp(log.createdAt)}
                        </TableCell>
                        <TableCell
                          sx={{
                            color: log.actor ? "text.primary" : "text.disabled",
                          }}
                        >
                          {log.actor ?? "Unknown"}
                        </TableCell>
                        <TableCell sx={{ color: "text.secondary" }}>
                          {log.category}
                        </TableCell>
                        <TableCell>{log.action}</TableCell>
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
                          colSpan={6}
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
                              <Stack direction="row" spacing={4} sx={{ mt: 1 }}>
                                {(log.details ?? []).map((detail) => (
                                  <Box key={detail.label}>
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        color: "text.secondary",
                                        display: "block",
                                      }}
                                    >
                                      {detail.label}
                                    </Typography>
                                    <Typography
                                      variant="body2"
                                      sx={{
                                        color: detail.value
                                          ? "text.primary"
                                          : "text.disabled",
                                      }}
                                    >
                                      {detail.value ?? EMPTY_VALUE}
                                    </Typography>
                                  </Box>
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
        </TableContainer>
        <Pagination
          count={pageCount}
          page={currentPage}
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
      </Card>
    </>
  );
}

export default AuditTrailWidget;
