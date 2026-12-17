import test from "node:test";
import assert from "node:assert/strict";
import { taskScope } from "../src/lib/taskScope.ts";
test("dashboard and task filters treat today's deadline as current", () => {
  const today = "2026-12-17";
  assert.equal(
    taskScope({ status: "جدید", due: today + "T00:00:00" }, today),
    "current",
  );
  assert.equal(
    taskScope({ status: "جدید", due: "2026-12-16" }, today),
    "overdue",
  );
  assert.equal(
    taskScope({ status: "بسته شده", due: "2026-12-16" }, today),
    "completed",
  );
});
