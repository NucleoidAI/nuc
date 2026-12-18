import { Iconify } from "@canmingir/link/platform/components";
import TaskIcon from "@mui/icons-material/Task";

import {
  Box,
  Chip,
  List,
  ListItem,
  ListItemButton,
  Stack,
  Typography,
  alpha,
} from "@mui/material";

type PaletteKey = "primary" | "success" | "error" | "grey";

const TASK_STATUS: Record<string, { label: string; palette: PaletteKey }> = {
  IN_PROGRESS: { label: "In Progress", palette: "primary" },
  COMPLETED: { label: "Completed", palette: "success" },
  FAILED: { label: "Failed", palette: "error" },
};

const getTaskStatus = (status: string) => {
  const { label, palette } = TASK_STATUS[status] ?? {
    label: status ? status.replace(/_/g, " ") : "Unknown",
    palette: "grey" as PaletteKey,
  };
  const color = palette === "grey" ? "grey.500" : `${palette}.main`;
  return { label, palette, color };
};

const TaskList = ({
  tasks,
  selectedTask,
  onTaskSelect,
}: {
  tasks: {
    id: string;
    description: string;
    status: string;
    createdAt: string;
  }[];
  selectedTask: { id: string };
  onTaskSelect: (task: {
    id: string;
    description: string;
    status: string;
    createdAt: string;
  }) => void;
}) => {
  if (!tasks || tasks.length === 0) {
    return (
      <Box sx={{ p: 6, textAlign: "center" }}>
        <Iconify
          icon="solar:inbox-line-duotone"
          width={64}
          sx={{ color: "text.disabled", mb: 2 }}
        />
        <Typography variant="h6" color="text.secondary" gutterBottom>
          No tasks found
        </Typography>
        <Typography variant="body2" color="text.disabled">
          Try adjusting your filters or create a new task
        </Typography>
      </Box>
    );
  }

  return (
    <List
      disablePadding
      sx={{
        height: "100%",
        minHeight: 0,
        overflowY: "auto",
      }}
    >
      {tasks.map((task) => {
        const isSelected = selectedTask?.id === task.id;
        const { label, palette, color } = getTaskStatus(task.status);

        return (
          <ListItem
            key={task.id}
            disablePadding
            sx={{
              borderBottom: "1px solid",
              borderColor: "divider",
              "&:last-child": { borderBottom: "none" },
            }}
          >
            <ListItemButton
              selected={isSelected}
              onClick={() => onTaskSelect(task)}
              sx={{
                p: 1,
                position: "relative",
                "&:hover": {
                  bgcolor: isSelected
                    ? (theme) => alpha(theme.palette.primary.main, 0.08)
                    : "action.hover",
                },
                "&.Mui-selected": {
                  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                  "&:hover": {
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                  },
                },
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                sx={{ width: "100%", alignItems: "center" }}
              >
                <Box
                  sx={{
                    width: 20,
                    height: 20,
                    borderRadius: 1.5,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    bgcolor: (theme) =>
                      alpha(
                        palette === "grey"
                          ? theme.palette.grey[500]
                          : theme.palette[palette].main,
                        0.1
                      ),
                    color,
                    flexShrink: 0,
                  }}
                >
                  <TaskIcon />
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 700,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "-webkit-box",
                      WebkitBoxOrient: "vertical",
                      lineHeight: 1,
                    }}
                  >
                    {task.description}
                  </Typography>

                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    flexWrap="wrap"
                    sx={{ gap: 0.5 }}
                  >
                    <Chip
                      size="small"
                      label={label}
                      sx={{
                        mt: 0.5,
                        height: 20,
                        fontSize: 11,
                        fontWeight: 800,
                        bgcolor: color,
                        color: "common.white",
                        "& .MuiChip-label": { px: 1 },
                        "&:hover": { bgcolor: color },
                      }}
                    />

                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 0.5,
                        mt: 1,
                        ml: 1,
                      }}
                    >
                      <Iconify icon="solar:calendar-linear" width={12} />
                      {new Date(task.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year:
                          new Date(task.createdAt).getFullYear() !==
                          new Date().getFullYear()
                            ? "numeric"
                            : undefined,
                      })}
                    </Typography>
                  </Stack>
                </Box>
              </Stack>
            </ListItemButton>
          </ListItem>
        );
      })}
    </List>
  );
};

export default TaskList;
