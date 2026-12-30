import AgentDrawer from "../../components/AgentDrawer/AgentDrawer";
import { Iconify } from "@canmingir/link/platform/components";
import { fDateTime } from "../../utils/formatTime";
import useAgents from "../../hooks/useAgents";
import useTaskStats from "../../hooks/useTaskStats";
import useTasks from "../../hooks/useTasks";

import {
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  MenuItem,
  Pagination,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";

type TaskStatus =
  | "COMPLETED"
  | "IN_PROGRESS"
  | "AWAITING"
  | "FAILED"
  | "PINNED";

const STATUS_LABEL: Record<TaskStatus, string> = {
  COMPLETED: "Completed",
  IN_PROGRESS: "In progress",
  AWAITING: "Awaiting supervision",
  FAILED: "Failed",
  PINNED: "Pinned",
};

const STATUS_COLOR: Record<
  TaskStatus,
  "success" | "error" | "primary" | "warning" | "default" | "secondary"
> = {
  COMPLETED: "success",
  IN_PROGRESS: "primary",
  AWAITING: "warning",
  FAILED: "error",
  PINNED: "secondary",
};

const TASKS_PER_PAGE = 10;

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

function StatusChip({ status }: { status: TaskStatus }) {
  return (
    <Chip
      label={STATUS_LABEL[status]}
      size="small"
      color={STATUS_COLOR[status]}
      variant="filled"
      sx={{ fontWeight: 600 }}
    />
  );
}

function TasksTableWidget({ range }: { range: { from: string; to: string } }) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | TaskStatus>("ALL");
  const [agentFilter, setAgentFilter] = useState<string>("ALL");
  const [tasksPage, setTasksPage] = useState(1);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);

  const { getTeamAgents } = useAgents();
  const { agents } = getTeamAgents();
  const { getStatusCounts } = useTaskStats();
  const { getTasksWithAgents } = useTasks(
    agentFilter === "ALL" ? "" : agentFilter,
    [],
    { page: 1, limit: TASKS_PER_PAGE }
  );
  const { tasks, total } = getTasksWithAgents({
    from: range.from,
    to: range.to,
    effectiveStatus: statusFilter === "ALL" ? undefined : statusFilter,
    page: tasksPage,
    limit: TASKS_PER_PAGE,
  });
  const { counts: statusCounts } = getStatusCounts({
    agentId: agentFilter === "ALL" ? undefined : agentFilter,
    from: range.from,
    to: range.to,
  });

  const taskRows = useMemo(() => {
    return tasks.map((task) => ({
      id: task.id,
      description: task.description,
      agent: task.Agent.name,
      agentId: task.Agent.id,
      status: task.effectiveStatus,
      startedAt: fDateTime(task.createdAt, "DD MMM, HH:mm") ?? "",
      duration: `${(task.durationMs / 1000).toFixed(1)}s`,
      tokens: task.totalTokens,
    }));
  }, [tasks]);

  const goToTask = (agentId: string, taskId: string) => {
    const agent = (agents ?? []).find((a) => a.id === agentId);
    if (!agent) return;

    setSelectedAgent(agent);
    setSelectedTaskId(taskId);
    setAgentDrawerOpen(true);
  };

  const tasksPageCount = Math.ceil((total || 0) / TASKS_PER_PAGE);

  useEffect(() => {
    setTasksPage(1);
  }, [range.from, range.to]);

  useEffect(() => {
    if (total === undefined) return;

    const lastPage = Math.max(tasksPageCount, 1);
    if (tasksPage > lastPage) setTasksPage(lastPage);
  }, [total, tasksPage, tasksPageCount]);

  const statusFilters: Array<{ key: "ALL" | TaskStatus; label: string }> = [
    { key: "ALL", label: `All ${statusCounts.total}` },
    { key: "COMPLETED", label: `Completed ${statusCounts.COMPLETED}` },
    { key: "IN_PROGRESS", label: `In progress ${statusCounts.IN_PROGRESS}` },
    {
      key: "AWAITING",
      label: `Awaiting supervision ${statusCounts.AWAITING}`,
    },
    { key: "FAILED", label: `Failed ${statusCounts.FAILED}` },
  ];

  return (
    <Card
      sx={{
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        overflow: "hidden",
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "flex-start", sm: "center" }}
        justifyContent="space-between"
        spacing={1.5}
        sx={{ p: 2 }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          All tasks
        </Typography>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ flexWrap: "wrap", gap: 1 }}
          alignItems={{ xs: "flex-start", sm: "center" }}
        >
          {statusFilters.map((filter) => (
            <Chip
              key={filter.key}
              label={filter.label}
              size="small"
              onClick={() => {
                setStatusFilter(filter.key);
                setTasksPage(1);
              }}
              color={statusFilter === filter.key ? "primary" : "default"}
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />
          ))}

          <FormControl sx={{ width: 150 }}>
            <Select
              size="small"
              value={agentFilter}
              onChange={(e) => {
                setAgentFilter(e.target.value);
                setTasksPage(1);
              }}
            >
              <MenuItem value="ALL">All agents</MenuItem>
              {(agents ?? []).map((agent) => (
                <MenuItem key={agent.id} value={agent.id}>
                  {agent.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Stack>

      <Box sx={{ overflowX: "auto" }}>
        <Table
          sx={{
            tableLayout: "fixed",
            minWidth: 880,
            "& th, & td": { py: 1.75, px: { xs: 1.5, xl: 2 } },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: { xs: "20%", xl: "22%" } }}>
                Task
              </TableCell>
              <TableCell sx={{ width: "20%" }}>Agent</TableCell>
              <TableCell sx={{ width: { xs: "19%", xl: "14%" } }}>
                Status
              </TableCell>
              <TableCell sx={{ width: { xs: "12%", xl: "13%" } }}>
                Started
              </TableCell>
              <TableCell sx={{ width: { xs: "9%", xl: "10%" } }}>
                Duration
              </TableCell>
              <TableCell align="right" sx={{ width: { xs: "8%", xl: "9%" } }}>
                Tokens
              </TableCell>
              <TableCell sx={{ width: "12%" }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {taskRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <Box sx={{ py: 6, textAlign: "center" }}>
                    <Iconify
                      icon="solar:clipboard-list-line-duotone"
                      width={40}
                      sx={{ color: "text.disabled", mb: 1 }}
                    />
                    <Typography variant="body2" color="text.disabled">
                      No tasks found for this filter
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              taskRows.map((task) => (
                <TableRow key={task.id} hover>
                  <TableCell sx={{ maxWidth: 200 }}>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {task.description}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{task.agent}</Typography>
                  </TableCell>
                  <TableCell>
                    <StatusChip status={task.status} />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {task.startedAt}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {task.duration}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    {formatTokens(task.tokens)}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {task.status === "FAILED" && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => goToTask(task.agentId, task.id)}
                      >
                        View task
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Box>

      {tasksPageCount > 1 && (
        <Stack alignItems="center" sx={{ py: 2 }}>
          <Pagination
            count={tasksPageCount}
            page={tasksPage}
            onChange={(_, value) => setTasksPage(value)}
          />
        </Stack>
      )}

      {agentDrawerOpen && (
        <AgentDrawer
          open={agentDrawerOpen}
          onClose={() => {
            setAgentDrawerOpen(false);
            setSelectedAgent(null);
            setSelectedTaskId(null);
          }}
          agent={selectedAgent}
          initialTab="tasks"
          initialTaskId={selectedTaskId}
          allAgentIds={(agents ?? []).map((a) => a.id)}
        />
      )}
    </Card>
  );
}

export default TasksTableWidget;
