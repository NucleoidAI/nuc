import { Iconify } from "@canmingir/link/platform/components";
import StepScoresAccordion from "./StepScoresAccordion";
import TaskList from "../../components/TaskList/TaskList";
import useAgents from "../../hooks/useAgents";
import useLoading from "../../hooks/useLoading";
import useTasks from "../../hooks/useTasks";

import {
  Box,
  Card,
  FormControl,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

const TASKS_PER_PAGE = 10;

type Task = {
  id: string;
  description: string;
  status: string;
  createdAt: string;
};

function TaskScoresWidget({
  agentId,
  height,
}: {
  agentId?: string;
  height?: number | string;
} = {}) {
  const isFixedAgent = Boolean(agentId);

  const { getTeamAgents } = useAgents();
  const { agents, loading } = getTeamAgents();

  const [selectedAgentId, setSelectedAgentId] = useState<string>(agentId ?? "");

  useEffect(() => {
    if (!isFixedAgent && !selectedAgentId && agents && agents.length > 0) {
      setSelectedAgentId(agents[0].id);
    }
  }, [isFixedAgent, selectedAgentId, agents]);

  const [page, setPage] = useState(1);

  const {
    tasks,
    total,
    loading: tasksLoading,
    steps,
    getSteps,
  } = useTasks(selectedAgentId, [], { page, limit: TASKS_PER_PAGE });

  const pageCount = Math.ceil((total || 0) / TASKS_PER_PAGE);

  useEffect(() => {
    if (total === undefined) return;

    const lastPage = Math.max(pageCount, 1);
    if (page > lastPage) setPage(lastPage);
  }, [total, page, pageCount]);

  const isTasksLoading = useLoading(tasksLoading);
  const isLoading = useLoading(loading);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const handleTaskSelect = (task: Task) => {
    setSelectedTask(task);
    getSteps(task.id);
  };

  return (
    <>
      {!isFixedAgent && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={2}
          sx={{ mb: 1 }}
        >
          <Box sx={{ minWidth: 240 }}>
            {isLoading ? (
              <Skeleton
                variant="rounded"
                height={40}
                sx={{ borderRadius: 1 }}
              />
            ) : (
              <FormControl fullWidth>
                <InputLabel>Agents</InputLabel>
                <Select
                  label="Agents"
                  value={selectedAgentId}
                  onChange={(e) => {
                    setSelectedAgentId(e.target.value);
                    setPage(1);
                  }}
                  renderValue={(val) => {
                    if (!val) return "Select an agent";
                    const agent = agents?.find(
                      (a: { id: string; name: string; icon?: string }) =>
                        a.id === val
                    );
                    return (
                      <Stack direction="row" alignItems="center" spacing={1}>
                        {agent?.icon && (
                          <Iconify icon={agent.icon} width={20} height={20} />
                        )}
                        <span>{agent?.name ?? val}</span>
                      </Stack>
                    );
                  }}
                >
                  <MenuItem value="" disabled>
                    Select an agent
                  </MenuItem>
                  {(agents ?? []).map((agent) => (
                    <MenuItem key={agent.id} value={agent.id}>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        {agent.icon && (
                          <Iconify icon={agent.icon} width={20} height={20} />
                        )}
                        <span>{agent.name}</span>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </Box>
        </Stack>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: isFixedAgent ? "0.5fr 1fr" : "400px 1fr",
          },
          gap: 1,
          height: height ?? (isFixedAgent ? "45vh" : "70vh"),
          minHeight: 0,
        }}
      >
        <Card
          sx={{
            borderRadius: 1,
            border: "1px solid",
            borderColor: "divider",
            height: "100%",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box
            sx={{
              p: 1,
              borderBottom: "1px solid",
              borderColor: "divider",
              flexShrink: 0,
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 900 }}>
              Tasks
            </Typography>
          </Box>
          {isTasksLoading ? (
            <Stack sx={{ p: 2, gap: 1.5, flex: 1, overflow: "hidden" }}>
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
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
              <TaskList
                tasks={tasks ?? []}
                selectedTask={selectedTask}
                onTaskSelect={handleTaskSelect}
              />
            </Box>
          )}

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

        <Card
          sx={{
            borderRadius: 1,
            border: "1px solid",
            borderColor: "divider",
            height: "100%",
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box
            sx={{
              p: 1,
              borderBottom: "1px solid",
              borderColor: "divider",
              flexShrink: 0,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <Iconify
                icon="material-symbols:linear-scale"
                width={18}
                sx={{ color: "text.secondary" }}
              />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Steps
              </Typography>
            </Stack>
          </Box>

          {!selectedTask ? (
            <Box sx={{ p: 2, textAlign: "center" }}>
              <Iconify
                icon="solar:inbox-line-duotone"
                width={48}
                sx={{ color: "text.disabled", mb: 1 }}
              />
              <Typography variant="body2" color="text.disabled">
                Select a task to see its steps
              </Typography>
            </Box>
          ) : steps && steps.length === 0 ? (
            <Box sx={{ p: 2, textAlign: "center" }}>
              <Typography variant="body2" color="text.disabled">
                No steps found for this task
              </Typography>
            </Box>
          ) : (
            <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
              {(steps ?? []).map((step) => (
                <StepScoresAccordion
                  key={step.id}
                  step={step}
                  readOnly={isFixedAgent}
                />
              ))}
            </Box>
          )}
        </Card>
      </Box>
    </>
  );
}

export default TaskScoresWidget;
