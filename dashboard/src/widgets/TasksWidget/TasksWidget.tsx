import { Iconify } from "@canmingir/link/platform/components";
import StatusToolbar from "../../components/StatusToolbar/StatusToolbar";
import TaskDetails from "../../components/TaskDetails/TaskDetails";
import TaskList from "../../components/TaskList/TaskList";
import TimeRangePicker from "../../components/TimeRangePicker/TimeRangePicker";
import dayjs from "dayjs";
import { resolveTimeRange } from "../../utils/resolveTimeRange";
import { useEvent } from "@nucleoidai/react-event";
import useLoading from "../../hooks/useLoading";
import useTasks from "../../hooks/useTasks";
import { useTheme } from "@mui/material/styles";

import {
  Box,
  Card,
  Dialog,
  DialogContent,
  IconButton,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import React, { useEffect, useMemo, useRef, useState } from "react";

const TASKS_PER_PAGE = 10;

const DATE_RANGES = [
  "All time",
  "Today",
  "Yesterday",
  "Last 7 days",
  "Last 30 days",
  "Custom",
];

const EMPTY_TASK = {
  id: "",
  description: "",
  status: "",
  createdAt: "",
  comment: "",
  result: "",
};

function getDateRange(label: string, customFrom: string, customTo: string) {
  if (label === "All time") return null;
  if (label === "Custom" && (!customFrom || !customTo)) return null;

  if (label === "Today" || label === "Yesterday") {
    const day = label === "Today" ? dayjs() : dayjs().subtract(1, "day");
    return {
      from: day.startOf("day").toISOString(),
      to: day.endOf("day").toISOString(),
    };
  }

  const range = resolveTimeRange(label, { from: customFrom, to: customTo });
  if (label === "Custom") return range;

  return { from: range.from, to: dayjs().endOf("day").toISOString() };
}

function TasksWidget({
  agentId,
  taskId,
  supervisionRaised = false,
}: {
  agentId: string;
  taskId?: string;
  supervisionRaised?: boolean;
}) {
  const [aiResponded] = useEvent("AI_RESPONDED", null);

  const [selectedStatus, setSelectedStatus] = useState<
    "All" | "COMPLETED" | "IN_PROGRESS" | "FAILED"
  >("All");
  const [query, setQuery] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [dateRange, setDateRange] = useState<string>("All time");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [page, setPage] = useState(1);

  const range = useMemo(
    () => getDateRange(dateRange, customFrom, customTo),
    [dateRange, customFrom, customTo]
  );

  const { tasks, total, steps, getSteps, getTask, getTasks, loading } =
    useTasks(agentId, [aiResponded], {
      page,
      limit: TASKS_PER_PAGE,
      status: selectedStatus === "All" ? undefined : selectedStatus,
      search,
      from: range?.from,
      to: range?.to,
    });

  const pageCount = Math.ceil((total || 0) / TASKS_PER_PAGE);

  useEffect(() => {
    if (total === undefined) return;

    const lastPage = Math.max(pageCount, 1);
    if (page > lastPage) setPage(lastPage);
  }, [total, page, pageCount]);

  const getTasksRef = useRef(getTasks);
  getTasksRef.current = getTasks;

  const isLoading = useLoading(loading);

  const [detailsExpanded, setDetailsExpanded] = useState<boolean>(false);
  const [selectedTask, setSelectedTask] = useState<{
    id: string;
    description: string;
    status: string;
    createdAt: string;
    comment: string;
    result: string | object | object[];
  }>(EMPTY_TASK);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const hasFilter =
    selectedStatus !== "All" || Boolean(search) || Boolean(range);

  const visibleTask =
    tasks.find((t) => t.id === selectedTask?.id) ??
    (selectedTask?.id ? selectedTask : tasks[0]);

  const resetList = () => {
    setPage(1);
    setSelectedTask(EMPTY_TASK);
  };

  useEffect(() => {
    if (!visibleTask) setDetailsExpanded(false);
  }, [visibleTask]);

  useEffect(() => {
    if (query.trim() === search) return;

    const timeout = setTimeout(() => {
      setSearch(query.trim());
      resetList();
    }, 300);

    return () => clearTimeout(timeout);
  }, [query, search]);

  useEffect(() => {
    if (!taskId) return;

    let active = true;
    setSelectedTask(EMPTY_TASK);

    getTask(taskId).then((task) => {
      if (active && task) {
        setSelectedTask((current) => (current?.id ? current : task));
      }
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line
  }, [taskId]);

  const selectedTaskId = selectedTask?.id;
  const isSelectedOnPage = tasks.some((t) => t.id === selectedTaskId);

  useEffect(() => {
    if (!selectedTaskId || isSelectedOnPage) return;

    let active = true;

    const interval = setInterval(() => {
      getTask(selectedTaskId).then((task) => {
        if (active && task) setSelectedTask(task);
      });
    }, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line
  }, [selectedTaskId, isSelectedOnPage]);

  useEffect(() => {
    if (!agentId) return;

    const interval = setInterval(() => {
      getTasksRef.current();
    }, 5000);

    return () => clearInterval(interval);
  }, [agentId]);

  useEffect(() => {
    if (!visibleTask?.id) return;

    getSteps(visibleTask.id);
    const interval = setInterval(() => {
      getSteps(visibleTask.id);
    }, 2000);

    return () => clearInterval(interval);
    // eslint-disable-next-line
  }, [visibleTask?.id]);

  const handleTaskSelect = (task) => {
    setSelectedTask(task);
  };

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        px: { xs: 1, md: 2 },
        pb: 2,
        display: "flex",
        flexDirection: "column",
        overflow: { xs: "auto", md: "hidden" },
      }}
    >
      <Stack
        spacing={2}
        sx={{
          flex: { xs: "none", md: 1 },
          minHeight: 0,
          overflow: { xs: "visible", md: "hidden" },
        }}
      >
        {!supervisionRaised && (
          <Card
            sx={{
              flexShrink: 0,
              borderRadius: 2,
              border: "1px solid",
              borderColor: "divider",
              p: 2,
            }}
          >
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems={{ xs: "stretch", sm: "center" }}
              >
                <StatusToolbar
                  statuses={["All", "COMPLETED", "IN_PROGRESS", "FAILED"]}
                  selectedStatus={selectedStatus}
                  handleChange={(e) => {
                    setSelectedStatus(e.target.value);
                    resetList();
                  }}
                />

                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search tasks by description..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <Iconify
                          icon="eva:search-fill"
                          sx={{ color: "text.disabled", mr: 1 }}
                        />
                      ),
                    },
                  }}
                />
              </Stack>
            </Stack>
          </Card>
        )}

        {!supervisionRaised && (
          <Box sx={{ flexShrink: 0 }}>
            <TimeRangePicker
              options={DATE_RANGES}
              range={dateRange}
              onRangeChange={(value) => {
                setDateRange(value);
                if (value !== "Custom") {
                  setCustomFrom("");
                  setCustomTo("");
                }
                resetList();
              }}
              customFrom={customFrom}
              customTo={customTo}
              onCustomFromChange={(value) => {
                setCustomFrom(value);
                resetList();
              }}
              onCustomToChange={(value) => {
                setCustomTo(value);
                resetList();
              }}
            />
          </Box>
        )}

        <Box
          sx={{
            flex: { xs: "none", md: 1 },
            minHeight: 0,
            overflow: { xs: "visible", md: "hidden" },
            display: "grid",
            gridTemplateColumns:
              supervisionRaised || detailsExpanded
                ? "1fr"
                : { xs: "1fr", md: "380px 1fr" },
            gridTemplateRows: { xs: "auto", md: "1fr" },
            gridAutoRows: "auto",
            gap: 2,
            alignItems: "stretch",
          }}
        >
          {!supervisionRaised && !detailsExpanded && (
            <Card
              sx={{
                borderRadius: 2,
                border: "1px solid",
                borderColor: "divider",
                height: { xs: 320, md: "100%" },
                flexShrink: 0,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
              }}
            >
              <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
                {isLoading ? (
                  <Stack sx={{ p: 2, gap: 1.5 }}>
                    {[...Array(6)].map((_, i) => (
                      <Skeleton
                        key={i}
                        variant="rounded"
                        height={56}
                        sx={{ borderRadius: 1 }}
                      />
                    ))}
                  </Stack>
                ) : (
                  <TaskList
                    tasks={tasks}
                    selectedTask={visibleTask}
                    onTaskSelect={handleTaskSelect}
                  />
                )}
              </Box>

              {pageCount > 1 && (
                <Pagination
                  count={pageCount}
                  page={page}
                  onChange={(_, value) => setPage(value)}
                  sx={{
                    pt: 2,
                    pb: 2,
                    display: "flex",
                    justifyContent: "center",
                  }}
                />
              )}
            </Card>
          )}

          <>
            {isMobile && (
              <Dialog
                open={false}
                onClose={() => setSelectedTask(null)}
                fullScreen
                slotProps={{
                  paper: {
                    sx: {
                      borderRadius: 0,
                    },
                  },
                }}
              >
                <Box
                  sx={{
                    px: 1,
                    py: 1.5,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    bgcolor: "background.default",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                  }}
                >
                  <IconButton onClick={() => setSelectedTask(null)}>
                    <Iconify icon="material-symbols:close" />
                  </IconButton>
                </Box>

                <DialogContent sx={{ p: 2 }}>
                  <TaskDetails
                    task={selectedTask}
                    steps={steps}
                    getSteps={getSteps}
                  />
                </DialogContent>
              </Dialog>
            )}

            <Card
              sx={{
                width: "100%",
                borderRadius: 2,
                border: "1px solid",
                borderColor: "divider",
                minHeight: { xs: "calc(100vh - 380px)", md: 0 },
                overflow: "hidden",
                display: "flex",
              }}
            >
              <Box
                sx={{
                  width: "100%",
                  p: 2,
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  minHeight: 0,
                  maxHeight: { xs: "calc(100vh - 380px)", md: "100%" },
                  overflowY: "auto",
                }}
              >
                {!visibleTask && hasFilter && !isLoading ? (
                  <Typography variant="body2" color="text.disabled">
                    No tasks found for this filter
                  </Typography>
                ) : (
                  <TaskDetails
                    task={visibleTask ?? selectedTask}
                    steps={steps}
                    getSteps={getSteps}
                    isExpanded={detailsExpanded}
                    onToggleExpand={() => setDetailsExpanded((prev) => !prev)}
                  />
                )}
              </Box>
            </Card>
          </>
        </Box>
      </Stack>
    </Box>
  );
}

export default TasksWidget;
