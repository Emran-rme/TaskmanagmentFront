import type { TaskFlow } from "./workflows";
import type { Task } from "./types";

export function workPhase(
  task: Pick<Task, "status" | "progress" | "blocker">,
  flow: TaskFlow | null | undefined,
) {
  if (task.status === "بسته شده") return "closed";
  if (flow?.enabled && flow.status !== "Bypassed") {
    if (flow.status !== "Waiting") return "paused";
    if (flow.stage === "approval") return "review";
    if (flow.stage !== "work") return "paused";
  } else if (task.status === "حل شده") return "review";
  if (task.blocker) return "blocked";
  return task.status === "جدید" && !task.progress ? "new" : "working";
}

export const phaseLabels = {
  new: "آماده شروع",
  working: "در حال انجام",
  blocked: "دارای مانع",
  review: "در انتظار تأیید",
  closed: "تکمیل شده",
  paused: "در انتظار گردش‌کار",
};
