import test from "node:test";
import assert from "node:assert/strict";
import { changeCompany, companyScope } from "../src/lib/companyScope.ts";

const names = ["Parent", "Child", "Other"];
test("the group includes all companies and clearing it allows parent only", () => {
  const group = changeCompany(["Parent"], names, "*", true);
  assert.deepEqual(group, ["*"]);
  assert.deepEqual(companyScope(["Parent", "*", "Child"]), ["*"]);
  const cleared = changeCompany(group, names, "*", false);
  assert.deepEqual(changeCompany(cleared, names, "Parent", true), ["Parent"]);
});
test("excluding a subsidiary revokes the wildcard, individual checks never add it", () => {
  const subset = changeCompany(["*"], names, "Child", false);
  assert.deepEqual(subset, ["Parent", "Other"]);
  assert.deepEqual(changeCompany(subset, names, "Child", true), [
    ...subset,
    "Child",
  ]);
});
