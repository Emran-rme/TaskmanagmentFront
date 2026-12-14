import { useState, useEffect, useRef } from "react";
import {
  useNavigate,
  Link,
  useSearchParams,
  useParams,
} from "react-router-dom";
import { useSelector } from "react-redux";
import {
  RootState,
  can,
  manages,
  canProject,
  canEditTask,
  canReassignTask,
  useWorkspaceQuery,
  useMutateMutation,
  errorText,
} from "../store";
import {
  Card,
  Field,
  input,
  button,
  secondary,
  Loading,
  ErrorBox,
} from "../components/ui";
import Modal from "../components/Modal";
import { TagPicker } from "../components/Tags";
import { useTagsQuery, useSetTaskTagsMutation } from "../lib/tags";
import DefinitionPicker from "../components/DefinitionPicker";
import OrganizationTreeSelect from "../components/OrganizationTreeSelect";
import PersonPicker from "../components/PersonPicker";
import MultiPersonPicker from "../components/MultiPersonPicker";
import JalaliDatePicker from "../components/JalaliDatePicker";
import Tasks from "./Tasks";
import { assignedIds, defaultRequestSources, statuses } from "../lib/types";
import { iso } from "../lib/jalali";
import { useTaskReturnPath } from "../lib/taskNavigation";
export default function TaskForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [projectId, setProjectId] = useState(
    (params.get("projectId") === "null" ? "" : params.get("projectId")) || "",
  );
  const [company, setCompany] = useState("");
  const [projectPickerOpen, setProjectPickerOpen] = useState(false);
  const [parentTaskId, setParentTaskId] = useState(
    params.get("parentTaskId") || "",
  );
  const { data: w, error: loadError } = useWorkspaceQuery();
  const [mutate, { isLoading }] = useMutateMutation();
  const [error, setError] = useState("");
  const { data: tagData, isLoading: tagsLoading, isError: tagsError } = useTagsQuery();
  const [setTaskTags, { isLoading: tagsSaving }] = useSetTaskTagsMutation();
  const [tagIds, setTagIds] = useState<string[]>([]);
  const tagsInitialized = useRef(false);
  useEffect(() => {
    if (!tagsInitialized.current && tagData) {
      setTagIds(tagData.taskTags.filter(t => t.taskId === id).map(t => t.tagId));
      tagsInitialized.current = true;
    }
  }, [id, tagData]);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [error]);
  const user = useSelector((state: RootState) => state.auth.user);
  const navigate = useNavigate();
  const returnTo = useTaskReturnPath();
  if (loadError) return <ErrorBox message={errorText(loadError)} />;
  if (!w) return <Loading />;
  const editing = id ? w.tasks.find((task) => task.id === id) : undefined;
  if (id && !editing) return <ErrorBox message="وظیفه یافت نشد." />;
  const requestedProjectId = editing ? editing.projectId : projectId;
  const selectedProject = w.projects.find(
    (p) =>
      p.id === requestedProjectId &&
      canProject(user, "tasks.write", p.company, p.id, w),
  );
  const taskCompany =
    selectedProject?.company ||
    editing?.company ||
    company ||
    w.companies.find((c) => can(user, "tasks.write", c)) ||
    "";
  const project = selectedProject || {
    id: editing?.projectId || "",
    name: editing?.projectId ? "پروژهٔ وظیفه" : "بدون پروژه (وظیفه مستقل)",
    company: taskCompany,
    unit: editing?.unit || "",
    requestSources: editing?.source ? Array.from(new Set([editing.source, ...defaultRequestSources])) : defaultRequestSources,
    supervisorId: undefined,
    managerId: undefined,
  };
  const close = () => navigate(returnTo);
  if (!editing && requestedProjectId && !selectedProject)
    return <ErrorBox message="پروژه یافت نشد یا مجوز ثبت وظیفه ندارید." />;
  if (!can(user, "tasks.write", taskCompany))
    return <ErrorBox message="مجوز ثبت وظیفه ندارید." />;
  if (editing && !canEditTask(user, editing, w))
    return <ErrorBox message="مجوز ویرایش این وظیفه را ندارید." />;
  const mayReassign = editing
    ? (!editing.projectId || !!selectedProject) && canReassignTask(user, editing, w)
    : user?.role === "Admin" ||
      manages(user, project.company) ||
      project.managerId === user?.id || !!w.managedProjectIds?.includes(project.id);
  const organization = w.organization?.length
    ? w.organization
    : w.companies.map((name) => ({
        id: name,
        name,
        type: "شرکت تابعه",
        parentId: null,
      }));
  const companyIds = organization
    .filter(
      (node) =>
        ["شرکت مادر", "شرکت تابعه"].includes(node.type) &&
        w.companies.includes(node.name) &&
        can(user, "tasks.write", node.name),
    )
    .map((node) => node.id);
  const duty = (id:number) => {
    const member=w.projectMembers?.find(m=>m.projectId===project.id && m.userId===id);
    return member?w.projectDuties?.[member.roleId]:undefined;
  };
  const assignees = w.users.filter(
    (person) =>
      person.enabled !== false &&
      (person.assignable !== false ||
        (!!editing && assignedIds(editing).includes(person.id))) &&
      (!project.id || (!!editing && assignedIds(editing).includes(person.id)) ||
        w.projectMembers?.some(
          (m) => m.projectId === project.id && m.userId === person.id && duty(person.id)!=="DutyReviewer",
        )) &&
      person.companies?.includes(project.company) &&
      (mayReassign ||
        (editing
          ? assignedIds(editing).includes(person.id)
          : person.id === user?.id)),
  );
  const approvers = w.users.filter(
    (person) =>
      person.enabled !== false &&
      (project.id ? (person.id===project.managerId || person.id===project.supervisorId || person.id===editing?.approverId ||
        ["DutyManager","DutyReviewer"].includes(duty(person.id)??"")) : person.role === "Manager" || person.role === "Admin") &&
      (!editing ||
        user?.role === "Admin" ||
        editing.approverId === user?.id ||
        person.id === editing.approverId) &&
      (person.role === "Admin" ||
        person.companies?.includes(project.company) ||
        person.id === project.supervisorId ||
        person.id === project.managerId),
  );
  return (
    <>
      <Tasks />
      <Modal
        title={editing ? "ویرایش وظیفه" : "ایجاد وظیفه جدید"}
        className="work-form-dialog task-compose"
        onClose={close}
        busy={isLoading}
      >
        <form
          key={editing?.id || "new"}
          className="work-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            if (tagsLoading || tagsError || tagsSaving) { setError("دریافت یا ذخیره تگ‌ها تکمیل نشده است."); return; }
            const data = new FormData(event.currentTarget);
            const file = data.get("attachment") as File;
            if (file?.size > 20 * 1024 * 1024) {
              setError("حداکثر حجم پیوست ۲۰ مگابایت است.");
              return;
            }
            const body = Object.fromEntries(data);
            delete body.attachment;
            const assigneeIds = data.getAll("assigneeIds").map(Number);
            if (!assigneeIds.length) {
              setError("حداقل یک انجام‌دهنده انتخاب کنید.");
              return;
            }
            if (String(body.due) < String(body.start)) {
              setError("مهلت انجام باید پس از تاریخ شروع یا برابر آن باشد.");
              return;
            }
            try {
              const task = await mutate({
                url: "tasks" + (editing ? "/" + editing.id : ""),
                method: editing ? "PUT" : "POST",
                body: {
                  ...body,
                  isMilestone: data.get("isMilestone") === "on",
                  projectId: project.id || null,
                  version: editing?.version,
                  assigneeId: assigneeIds[0],
                  assigneeIds,
                  approverId: Number(body.approverId),
                  estimate: Number(body.estimate),
                  parentTaskId: body.parentTaskId || null,
                },
              }).unwrap();
              await setTaskTags({ id: task.id, tagIds }).unwrap();
              if (file?.size) {
                const upload = new FormData();
                upload.append("file", file);
                await mutate({
                  url: `tasks/${task.id}/files`,
                  body: upload,
                }).unwrap();
              }
              navigate(`/tasks/${task.id}`, { state: { returnTo } });
            } catch (err) {
              setError(errorText(err));
            }
          }}
        >
          <div className="work-form-content" ref={contentRef}>
            <p className="form-intro">
              عنوان و افراد مسئول را مشخص کنید. موارد تکمیلی در انتهای فرم قرار
              دارند.
            </p>
            {error && <ErrorBox message={error} />}
            <fieldset disabled={isLoading} className="form-section">
              <legend>اطلاعات وظیفه</legend>
              <div className="form-grid">
                <div className="form-full">
                  <Field label="عنوان وظیفه *">
                    <input
                      className={input}
                      name="title"
                      placeholder="چه کاری باید انجام شود؟"
                      required
                      maxLength={300}
                      defaultValue={editing?.title}
                    />
                  </Field>
                </div>
                {!!project.id && (
                  <label className="form-full flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="isMilestone"
                      defaultChecked={editing?.isMilestone || false}
                    />
                    نقطه عطف پروژه — هنگام تحویل، برای تأییدکننده پیامک ثبت
                    می‌شود.
                  </label>
                )}
                <input type="hidden" name="projectId" value={project.id} />
                {project.id && (
                  <input type="hidden" name="company" value={project.company} />
                )}
                {project.id ? (
                  <input type="hidden" name="unit" value={project.unit} />
                ) : (
                  <>
                    <OrganizationTreeSelect
                      label="شرکت"
                      name="company"
                      nodes={organization}
                      allowedIds={companyIds}
                      value={taskCompany}
                      disabled={!!editing}
                      onChange={(name) => {
                        setCompany(name);
                        setParentTaskId("");
                      }}
                    />
                    <Field label="واحد *">
                      <select
                        key={taskCompany}
                        className={input}
                        name="unit"
                        required
                        defaultValue={editing?.unit || ""}
                      >
                        <option value="">انتخاب واحد</option>
                        {!!editing?.unit && !w.units.includes(editing.unit) && <option value={editing.unit}>{editing.unit}</option>}
                        {w.units
                          .filter((u) => {
                            const nodes = w.organization || [];
                            let node = nodes.find((n) => n.name === u);
                            const seen = new Set<string>();
                            while (node && !seen.has(node.id)) {
                              seen.add(node.id);
                              if (node.name === taskCompany) return true;
                              const parentId = node.parentId;
                              node = nodes.find((n) => n.id === parentId);
                            }
                            return !nodes.length;
                          })
                          .map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                      </select>
                    </Field>
                  </>
                )}
                {!params.get("projectId") && (
                  <Field label="پروژه (اختیاری)">
                    <button
                      type="button"
                      aria-label="انتخاب پروژه"
                      aria-haspopup="dialog"
                      aria-expanded={projectPickerOpen}
                      className={input + " text-right"}
                      disabled={!!editing}
                      onClick={() => setProjectPickerOpen(true)}
                    >
                      {project.name} ⌄
                    </button>
                    {projectPickerOpen && (
                      <Modal
                        title="انتخاب پروژه"
                        compact
                        onClose={() => setProjectPickerOpen(false)}
                        className="organization-tree-dialog"
                      >
                        <DefinitionPicker
                          title="پروژه"
                          selectedId={project.id}
                          items={[
                            { id: "", name: "بدون پروژه (وظیفه مستقل)" },
                            ...w.projects
                              .filter((p) =>
                                canProject(
                                  user,
                                  "tasks.write",
                                  p.company,
                                  p.id,
                                  w,
                                ),
                              )
                              .map((p) => ({
                                id: p.id,
                                name: p.name,
                                subtitle: [p.company, p.unit]
                                  .filter(Boolean)
                                  .join(" · "),
                              })),
                          ]}
                          onSelect={(id) => {
                            setProjectId(String(id));
                            setParentTaskId("");
                            setProjectPickerOpen(false);
                          }}
                        />
                      </Modal>
                    )}
                  </Field>
                )}
                <Field label="منبع درخواست (اختیاری)">
                  <select
                    className={input}
                    key={"source-" + project.id}
                    name="source"
                    defaultValue={editing?.source || ""}
                  >
                    <option value="">بدون منبع درخواست</option>
                    {Array.from(
                      new Set([
                        ...(project.requestSources || defaultRequestSources),
                        ...(editing?.source ? [editing.source] : []),
                      ]),
                    ).map((source) => (
                      <option key={source}>{source}</option>
                    ))}
                  </select>
                </Field>
                <p className="form-context form-full">
                  {project.id
                    ? project.company +
                      " / " +
                      project.unit +
                      " · منابع درخواست در تنظیمات پروژه قابل تعریف‌اند."
                    : "وظیفه مستقل در کارتابل انجام‌دهنده نمایش داده می‌شود."}
                </p>
              </div>
            </fieldset>
            <fieldset disabled={isLoading} className="form-section">
              <legend>انجام‌دهنده و تأییدکننده</legend>
              {mayReassign && user?.role !== "Admin" && (
                <p className="mb-4 text-xs leading-7 text-slate-500 dark:text-slate-400">
                  گیرندگان از پرسنل فعال واحد شما و زیرواحدهای آن انتخاب
                  می‌شوند. برای وظیفه پروژه‌ای، فرد باید عضو همان پروژه هم باشد.
                </p>
              )}
              <div className="form-grid">
                <MultiPersonPicker
                  key={"assignee-" + project.id + taskCompany}
                  name="assigneeIds"
                  label="تخصیص به (چند انتخابی) *"
                  users={assignees}
                  emptyMessage={
                    !project.company
                      ? "شرکت این پروژه مشخص نشده است؛ ابتدا شرکت و واحد را در ویرایش پروژه تعیین کنید."
                      : "کاربر فعالی با انتساب به شرکت این پروژه یافت نشد؛ پرونده پرسنلی و انتساب شرکت افراد را بررسی کنید."
                  }
                  defaultValue={
                    editing
                      ? assignedIds(editing)
                      : params.get("assigneeId")
                        ? [Number(params.get("assigneeId"))]
                        : assignees.length === 1
                          ? [assignees[0].id]
                          : []
                  }
                />
                <PersonPicker
                  key={"approver-" + project.id + taskCompany}
                  name="approverId"
                  label="تأییدکننده وظیفه *"
                  users={approvers}
                  defaultValue={
                    editing?.approverId ||
                    project.supervisorId ||
                    project.managerId
                  }
                />
                <p className="form-context form-full">
                  تأییدکننده می‌تواند ناظر پروژه باشد؛ بستن وظیفه پس از تأیید
                  خروجی انجام می‌شود.
                </p>
              </div>
            </fieldset>
            <fieldset disabled={isLoading} className="form-section">
              <legend>زمان‌بندی و اولویت</legend>
              <div className="form-grid">
                <Field label="تاریخ شروع *">
                  <JalaliDatePicker
                    name="start"
                    label="انتخاب تاریخ شروع"
                    required
                    defaultValue={
                      editing?.start || params.get("date") || iso(new Date())
                    }
                  />
                </Field>
                <Field label="مهلت انجام *">
                  <JalaliDatePicker
                    name="due"
                    label="انتخاب مهلت انجام"
                    required
                    defaultValue={
                      editing?.due ||
                      params.get("date") ||
                      iso(new Date(Date.now() + 7 * 86400000))
                    }
                  />
                </Field>
                <Field label="اولویت">
                  <select
                    className={input}
                    name="priority"
                    defaultValue={editing?.priority || "عادی"}
                  >
                    {w.priorities.map((priority) => (
                      <option key={priority}>{priority}</option>
                    ))}
                  </select>
                </Field>
                <Field label="وضعیت">
                  <select
                    className={input}
                    name="status"
                    disabled={!!editing}
                    defaultValue={editing?.status || "جدید"}
                  >
                    {statuses
                      .filter(
                        (status) =>
                          status !== "بسته شده" || editing?.status === status,
                      )
                      .map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                  </select>
                  <small className="form-context">
                    بستن وظیفه پس از تأیید خروجی انجام می‌شود.
                  </small>
                </Field>
              </div>
            </fieldset>
            <details className="form-section form-advanced">
              <summary>
                توضیحات، پیوست و تنظیمات تکمیلی <small>اختیاری</small>
              </summary>
              <div className="form-grid mt-4">
                <div className="form-full">
                  <Field label="توضیحات">
                    <textarea
                      className={input}
                      name="description"
                      rows={3}
                      placeholder="جزئیات و معیار انجام کار…"
                      defaultValue={editing?.description}
                    />
                  </Field>
                </div>
                <Field label="خروجی مورد انتظار">
                  <textarea
                    className={input}
                    name="expectedOutput"
                    rows={3}
                    defaultValue={editing?.expectedOutput}
                  />
                </Field>
                <Field label="فایل پیوست">
                  <input className={input} name="attachment" type="file" />
                  <small className="form-context">حداکثر ۲۰ مگابایت</small>
                </Field>
                <Field label="برآورد ساعت">
                  <input
                    className={input}
                    type="number"
                    name="estimate"
                    min={1}
                    max={100000}
                    defaultValue={editing?.estimate || 8}
                  />
                </Field>
                <input
                  type="hidden"
                  name="parentTaskId"
                  value={editing?.parentTaskId || parentTaskId}
                />
                <Field label="وظیفه والد (اختیاری)">
                  <select
                    className={input}
                    disabled={!!editing}
                    value={editing?.parentTaskId || parentTaskId}
                    onChange={(event) => setParentTaskId(event.target.value)}
                  >
                    <option value="">بدون والد</option>
                    {w.tasks
                      .filter(
                        (task) =>
                          task.id !== editing?.id &&
                          (task.projectId || "") === project.id &&
                          task.company === taskCompany &&
                          task.status !== "بسته شده" &&
                          canEditTask(user, task, w),
                      )
                      .map((task) => (
                        <option key={task.id} value={task.id}>
                          {task.title}
                        </option>
                      ))}
                  </select>
                </Field>
                <div className="form-full task-tags-section">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="text-sm font-semibold">برچسب‌ها <span className="font-normal text-slate-500 dark:text-slate-400">(اختیاری)</span></label>
                    {tagsSaving && <span className="text-xs text-slate-500 dark:text-slate-400">در حال ذخیره…</span>}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/40" aria-label="انتخاب برچسب‌های وظیفه">
                    <TagPicker value={tagIds} onChange={(next) => {
                      const previous = tagIds;
                      setTagIds(next);
                      if (editing) void setTaskTags({ id: editing.id, tagIds: next }).unwrap().catch((err) => {
                        setTagIds(previous);
                        setError(errorText(err));
                      });
                    }} create />
                    {!editing && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">پس از ثبت وظیفه، برچسب‌ها به آن متصل می‌شوند.</p>}
                  </div>
                </div>
              </div>
            </details>
          </div>
          <div className="work-form-footer">
            <span className="form-context">
              {editing ? editing.code : "کد وظیفه خودکار ایجاد می‌شود."}
            </span>
            <div>
              <button
                className={secondary}
                type="button"
                disabled={isLoading}
                onClick={close}
              >
                انصراف
              </button>
              <button className={button} disabled={isLoading}>
                {isLoading
                  ? "در حال ذخیره…"
                  : editing
                    ? "ذخیره تغییرات"
                    : "ایجاد وظیفه"}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
