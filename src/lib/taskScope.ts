import type { Task } from "./types";

export const scopes = {
  overdue: "معوق",
  current: "در جریان",
  completed: "انجام‌شده",
} as const;

export function taskScope(
  task: Pick<Task, "status" | "due">,
  today: string,
): keyof typeof scopes {
  if (task.status === "بسته شده") return "completed";
  return task.due.slice(0, 10) < today ? "overdue" : "current";
}
