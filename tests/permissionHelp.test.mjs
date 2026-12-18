import test from "node:test";
import assert from "node:assert/strict";
import { permissionHelp } from "../src/lib/permissionHelp.ts";

test("referral level and company scope describe separate grants", () => {
  assert.match(permissionHelp("referrals.level5", ""), /۵/);
  assert.match(permissionHelp("referrals.company", ""), /سطح گیرنده/);
});
test("custom permissions describe their configured operations", () => {
  const text = permissionHelp("custom", "گزارش", ["چاپ", "مشاهده"]);
  assert.match(text, /چاپ، مشاهده/);
});
