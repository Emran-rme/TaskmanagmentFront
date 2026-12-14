import test from "node:test";
import assert from "node:assert/strict";
import {canCloseTask,canEditTask,canProject,canManageProject} from "../src/lib/access.ts";
import { can, manages } from "../src/lib/access.ts";
const task={id:"task",projectId:"project",company:"C",assigneeId:1,assigneeIds:[1],approverId:2};
const workspace={projects:[{id:"project",managerId:3,company:"C"}],projectPermissions:{project:["tasks.read","tasks.write","projects.write"]}};
const user=(id,role="Member")=>({id,role,enabled:true,permissions:["tasks.read","tasks.write","projects.write"],companyPermissions:{C:["tasks.read","tasks.write","projects.write"]},managedCompanies:role==="Manager"?["C"]:[]});
test("an account awaiting role selection cannot manage a project", () => {
  const pending = { ...user(3, "Admin"), contextRequired: true };
  assert.equal(can(pending, "projects.write", "C"), false);
  assert.equal(manages(pending, "C"), false);
  assert.equal(canManageProject(pending, workspace.projects[0], workspace), false);
});
test("a project write grant also requires company write permission", () => {
  const manager = { ...user(3), companyPermissions: { C: ["projects.read"] } };
  assert.equal(canManageProject(manager, workspace.projects[0], workspace), false);
});
test("non-admin assignee cannot approve another owner's task; Admin is exempt",()=>{
 for(const role of ["Manager","Member"]){assert.equal(canEditTask(user(1,role),task,workspace),true);assert.equal(canCloseTask(user(1,role),task,workspace),false);}
 const admin = { ...user(1, "Admin"), permissions: ["system.admin"], companyPermissions: { C: ["system.admin"] } };
 assert.equal(canCloseTask(admin,task,workspace),true);
 assert.equal(canCloseTask(user(1,"Admin"),task,workspace),false);
 assert.equal(canCloseTask(user(2),task,workspace),true);
});
test("supervisors remain scoped to their own tasks, including standalone tasks",()=>{
 assert.equal(canCloseTask(user(3,"Manager"),task,workspace),false);
 assert.equal(canEditTask(user(4,"Manager"),{...task,projectId:null},workspace),false);
 assert.equal(canCloseTask(user(2,"Manager"),{...task,projectId:null},workspace),true);
 assert.equal(canCloseTask(user(2,"Manager"),{...task,approverId:3},workspace),false);
});
test("project grants and actual project ownership control buttons",()=>{
 assert.equal(canEditTask(user(4,"Manager"),task,workspace),false);
 assert.equal(canEditTask(user(3),task,workspace),true);
 assert.equal(canCloseTask(user(3),task,workspace),false);
 assert.equal(canManageProject(user(4,"Manager"),workspace.projects[0],workspace),false);
 assert.equal(canManageProject(user(3),workspace.projects[0],workspace),true);
 const readOnly={...workspace,projectPermissions:{project:["tasks.read"]}};
 assert.equal(canEditTask(user(1),task,readOnly),false);
 assert.equal(canCloseTask(user(2),task,readOnly),false);
 assert.equal(canProject(user(1),"tasks.write","C","project",{...workspace,projectPermissions:{}}),false);
});

test("delegated managers need both role and project rights",()=>{
 const actor={...user(1),companyPermissions:{C:["projects.write"]}};
 const project={id:"p",managerId:2,company:"C"};
 const w={managedProjectIds:["p"],projectPermissions:{p:["projects.write"]}};
 assert.equal(canManageProject(actor,project,w),true);
 assert.equal(canManageProject(actor,project,{...w,managedProjectIds:[]}),false);
 assert.equal(canManageProject({...actor,companyPermissions:{C:[]}},project,w),false);
});
