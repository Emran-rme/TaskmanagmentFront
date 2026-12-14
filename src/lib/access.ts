import type { User, Task, Project, Workspace } from "./types";

export function can(user: User | null, permission: string, company?: string) {
  if (!user || user.enabled === false || user.contextRequired) return false;
  const grants = company && user.companyPermissions
    ? user.companyPermissions[company]
    : user.permissions;
  return !!grants && (grants.includes(permission) || grants.includes("system.admin"));
}

export const manages = (user: User | null, company: string) =>
  !!user && user.enabled !== false && !user.contextRequired && !!user.managedCompanies?.includes(company);
export const canProject = (
  u: User | null,
  permission: string,
  company: string,
  projectId: string | null | undefined,
  w: Workspace,
) =>
  can(u, permission, company) &&
  (can(u, "system.admin") ||
    !projectId ||
    !!w.projectPermissions?.[projectId]?.includes(permission));
export const canEditTask = (u: User | null, t: Task, w: Workspace) =>
  canProject(u, "tasks.write", t.company, t.projectId, w) &&
  (can(u, "system.admin") ||
    t.approverId === u?.id ||
    (t.assigneeIds?.length ? t.assigneeIds : [t.assigneeId]).includes(
      u?.id || 0,
    ) ||
    (!!t.projectId &&
      w.projects.some((p) => p.id === t.projectId && (p.managerId === u?.id || !!w.managedProjectIds?.includes(p.id)))));
export const canCloseTask = (u: User | null, t: Task, w: Workspace) =>
  canProject(u, "tasks.write", t.company, t.projectId, w) &&
  (can(u, "system.admin") || t.approverId === u?.id);
export const canReassignTask = (u: User | null, t: Task, w: Workspace) =>
  canEditTask(u, t, w) &&
  (manages(u, t.company) ||
    t.approverId === u?.id ||
    (!!t.projectId &&
      w.projects.some((p) => p.id === t.projectId && (p.managerId === u?.id || !!w.managedProjectIds?.includes(p.id)))));
export const canManageProject = (u: User | null, p: Project, w: Workspace) =>
  !!u &&
  u.enabled !== false &&
  !u.contextRequired &&
  (can(u, "system.admin", p.company) ||
    ((p.managerId === u.id || !!w.managedProjectIds?.includes(p.id)) &&
      can(u, "projects.write", p.company) &&
      !!w.projectPermissions?.[p.id]?.includes("projects.write")));
