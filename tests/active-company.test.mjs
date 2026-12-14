import test from "node:test";
import assert from "node:assert/strict";
import { activeCompany } from "../src/lib/activeCompany.ts";
const role = {
  companies: ["Subsidiary", "Group"],
  companyTree: [
    { name:"Subsidiary", type:"شرکت تابعه", parentId:"group" },
    { name:"Group", type:"شرکت مادر", parentId:null },
  ],
};
test("group role defaults to the parent instead of the first subsidiary", () => {
  assert.equal(activeCompany(role), "Group");
  assert.equal(activeCompany(role,"*"), "Group");
  assert.equal(activeCompany(role,"Subsidiary"), "Subsidiary");
});
test("use all companies only when granted and preserve manual choice", () => {
  const all = {...role, companies:[...role.companies,"*"]};
  assert.equal(activeCompany(all), "*");
  assert.equal(activeCompany(all,"Subsidiary"), "Subsidiary");
});
test("role change never retains an unauthorized parent", () => {
  assert.equal(activeCompany({...role,companies:["Subsidiary"]},"Group"), "Subsidiary");
  assert.equal(activeCompany({companies:[]}), "");
});
