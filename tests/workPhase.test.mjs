import test from "node:test";
import assert from "node:assert/strict";
import { workPhase } from "../src/lib/workPhase.ts";

const task = { status: "در حال انجام", blocker: "", progress: 60 };
const flow = { enabled: true, status: "Waiting", stage: "approval" };
test("reporting, blocking and submission are separate phases", () => {
  assert.equal(
    workPhase({ ...task, status: "جدید", progress: 0 }, null),
    "new",
  );
  assert.equal(workPhase(task, null), "working");
  assert.equal(workPhase({ ...task, blocker: "منتظر پاسخ" }, null), "blocked");
  assert.equal(workPhase({ ...task, status: "حل شده" }, null), "review");
  assert.equal(workPhase({ ...task, status: "بسته شده" }, flow), "closed");
});
test("workflow overrides display status and does not permit delivery in a wait step", () => {
  assert.equal(workPhase(task, flow), "review");
  assert.equal(
    workPhase({ ...task, status: "حل شده" }, { ...flow, stage: "work" }),
    "working",
  );
  assert.equal(workPhase(task, { ...flow, stage: "delay" }), "paused");
  assert.equal(workPhase(task, { ...flow, status: "Bypassed" }), "working");
});
