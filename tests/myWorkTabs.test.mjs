import test from "node:test";
import assert from "node:assert/strict";
import { workTabItems } from "../src/lib/myWorkSearch.ts";

test("my tasks only includes actionable assignments, all retains waiting and review items", () => {
  const mine = { kind: "project-task", actionable: true, due: "2026-12-16" };
  const waiting = { ...mine, actionable: false };
  const review = { ...mine, kind: "approval", due: "2026-12-17" };
  const todo = { kind: "todo", actionable: true };
  const rows = [mine, waiting, review, todo];
  const groups = workTabItems(rows, "2026-12-17");
  assert.deepEqual(groups.all, rows);
  assert.deepEqual(groups.tasks, [mine]);
  assert.deepEqual(groups.reviews, [review]);
  assert.deepEqual(groups.overdue, [mine]);
  assert.deepEqual(groups.todo, [todo]);
});
