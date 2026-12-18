export interface User {
  contextRequired?: boolean;
  assignable?: boolean;
  inChart?: boolean;
  companyPermissions?: Record<string, string[]>;
  managedCompanies?: string[];
  companies?: string[];
  projectCompanies?: string[];
  position?: string;
  unit?: string;
  roleNames?: string[];
  activeRoleName?: string;
  enforceReferralHierarchy?: boolean;
  id: number;
  username: string;
  name: string;
  role: string;
  permissions: string[];
  enabled: boolean;
  authSource: string;
  ldapUsername?: string;
  personnelId?: string;
  company?: string;
}
export interface Task {
  isMilestone?: boolean;
  createdAt?: string;
  id: string;
  code: string;
  title: string;
  projectId: string | null;
  parentTaskId?: string;
  company: string;
  unit: string;
  management: string;
  assigneeId: number;
  assigneeIds?: number[];
  kanbanColumnId?: string;
  approverId?: number;
  start: string;
  due: string;
  estimate: number;
  weight: number;
  source: string;
  priority: string;
  status: string;
  progress: number;
  weightedProgress?: number | null;
  relativeWeightShare?: number | null;
  description: string;
  expectedOutput: string;
  deliveredOutput: string;
  blocker: string;
  quality: number;
  version: string;
}
export const defaultRequestSources = ["صورتجلسه", "کمیته", "دستور"];
export const assignedIds = (
  task: Pick<Task, "assigneeId" | "assigneeIds">,
): number[] =>
  task.assigneeIds?.length ? task.assigneeIds : [task.assigneeId];
export const assignedNames = (
  task: Pick<Task, "assigneeId" | "assigneeIds">,
  users: User[],
) =>
  assignedIds(task)
    .map((id) => users.find((user) => user.id === id)?.name || "کاربر ثبت‌شده")
    .join("، ");
export interface TaskAttachment {
  id: string;
  name: string;
  size: number;
  createdAt: string;
  reportId?: string;
  uploadedBy?: number;
}
export interface TaskReport {
  id: string;
  text: string;
  authorId: number;
  createdAt: string;
  mentionIdsJson: string;
}
export interface TaskHistory {
  id: string;
  action: string;
  actorId: number;
  createdAt: string;
  status: string;
  progress: number;
  previousStatus?: string;
  previousProgress?: number;
  changesJson?: string;
}
export interface Project {
  weightedProgress?: number;
  requestSources?: string[];
  company: string;
  unit: string;
  description: string;
  coverColor: string;
  coverImage: string;
  hasCoverImage?: boolean;
  id: string;
  name: string;
  code: string;
  sponsor: string;
  managerId: number;
  supervisorId?: number;
  requesterId?: number;
  start: string;
  end: string;
  budget: number;
  status: string;
}
export interface Settings {
  weeklyReportEnabled?: boolean;
  weeklyReportSms?: boolean;
  weeklyReportDay?: number;
  weeklyReportMinute?: number;
  email: boolean;
  sms: boolean;
  inApp: boolean;
  reminder: number;
  approval: boolean;
}
export interface Workspace {
  taskCreators?: Record<string, number>;
  projectPermissions?: Record<string, string[]>;
  managedProjectIds?: string[];
  projectDuties?: Record<string,string>;
  projectMembers?: { projectId: string; userId: number; roleId: string }[];
  organization?: {
    id: string;
    code?: string;
    parentId?: string;
    name: string;
    type: string;
  }[];
  tasks: Task[];
  projects: Project[];
  users: User[];
  settings: Settings;
  companies: string[];
  units: string[];
  statuses: string[];
  priorities: string[];
}
export const statuses = ["جدید", "در حال انجام", "حل شده", "بسته شده"];

export interface MyWorkPage {
  today: string;
  total: number;
  overdue: number;
  items: {
    key: string;
    kind: string;
    title: string;
    code: string;
    projectName: string;
    company: string;
    status: string;
    priority: string;
    due: string | null;
    href: string;
    actionable: boolean;
  }[];
}

export interface DashboardData {
  tasks: Pick<
    Task,
    | "id"
    | "code"
    | "title"
    | "projectId"
    | "unit"
    | "assigneeId"
    | "assigneeIds"
    | "approverId"
    | "start"
    | "due"
    | "createdAt"
    | "priority"
    | "status"
  >[];
  projects: Pick<
    Project,
    "id" | "name" | "company" | "unit" | "managerId" | "start" | "status" | "weightedProgress"
  >[];
  users: User[];
}
