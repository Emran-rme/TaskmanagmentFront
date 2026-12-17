import { ShareLink } from "./Collaboration";
import TaskTree from "../components/TaskTree";
import TaskWorkflowPanel from "../components/TaskWorkflowPanel";
import TaskSteps from "../components/TaskSteps";
import TaskActivity, { activityDate } from "../components/TaskActivity";
import TaskAttachments from "../components/TaskAttachments";
import DeleteButton from "../components/DeleteButton";
import Modal from "../components/Modal";
import Tasks from "./Tasks";
import { useTaskReturnPath } from "../lib/taskNavigation";
import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  UserRound,
  FolderKanban,
  CalendarDays,
  Pencil,
  Users,
  Mail,
} from "lucide-react";
import {
  RootState,
  useDetailQuery,
  useTaskFlowQuery,
  useWorkspaceQuery,
  useMutateMutation,
  errorText,
  canEditTask,
  canCloseTask,
} from "../store";
import { button, secondary, Loading, ErrorBox } from "../components/ui";

import { jalali, fa } from "../lib/jalali";
import { Task, assignedIds } from "../lib/types";
import { shouldReviewDelivery } from "../lib/deliveryReview";
export default function TaskDetail() {
  const { id = "" } = useParams();
  const { currentData: d, error: detailError } = useDetailQuery(id);
  const {
    currentData: taskFlow,
    isSuccess: flowLoaded,
    isError: flowFailed,
  } = useTaskFlowQuery(id);
  const { data: w } = useWorkspaceQuery();
  const [mutate, { isLoading }] = useMutateMutation();

  const [error, E] = useState("");
  const [success, S] = useState("");
  const { user } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const returnTo = useTaskReturnPath();
  const reviewReady =
    !!d &&
    !!w &&
    d.task.id === id &&
    shouldReviewDelivery(
      d.task.status,
      canCloseTask(user, d.task, w),
      taskFlow,
      flowLoaded,
    );
  if (detailError) return <ErrorBox message={errorText(detailError)} />;
  if (!d || !w) return <Loading />;
  const task = d.task as Task;
  const project = w.projects.find((project) => project.id === task.projectId);
  const canParticipate = canEditTask(user, task, w);
  const editable = canParticipate && task.status !== "بسته شده";
  const reviewer = canCloseTask(user, task, w);
  async function send(
    url: string,
    body: unknown,
    method = "POST",
    message = "اطلاعات با موفقیت ثبت شد.",
  ) {
    E("");
    S("");
    try {
      await mutate({ url, body, method }).unwrap();
      S(message);
      return true;
    } catch (error) {
      E(errorText(error));
      return false;
    }
  }
  const personChip = (id: number) => (
    <span className="person-chip" key={id}>
      <UserRound size={17} />
      {w.users.find((person) => person.id === id)?.name || "کاربر ثبت‌شده"}
    </span>
  );
  return (
    <>
      <Tasks />
      <Modal
        title="جزئیات وظیفه"
        busy={isLoading}
        className="task-detail-dialog"
        onClose={() => navigate(returnTo)}
      >
        <div className="task-detail-columns">
          <section className="task-detail-main" aria-label="جزئیات وظیفه">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="min-w-0 flex-auto break-words text-lg font-bold">{task.title}</h1>
              {task.isMilestone && (
                <span className="rounded-full bg-violet-100 px-3 py-1 text-xs text-violet-700 dark:bg-violet-950 dark:text-violet-200">
                  نقطه عطف پروژه
                </span>
              )}
              <div className="flex flex-wrap items-center gap-1">
                <ShareLink key={task.id} kind="tasks" id={task.id} />
                {editable && (
                  <Link
                    className="project-icon-action"
                    title="ویرایش وظیفه"
                    aria-label="ویرایش وظیفه"
                    to={`/tasks/${task.id}/edit`}
                  >
                    <Pencil size={16} />
                  </Link>
                )}
                <DeleteButton
                  iconOnly
                  entity="tasks"
                  id={task.id}
                  label={task.title}
                  ownerId={
                    assignedIds(task).includes(user?.id || 0)
                      ? user?.id
                      : task.assigneeId
                  }
                  onDeleted={() => navigate(returnTo)}
                />
              </div>
            </div>
            <span className="task-code" dir="ltr">
              #{task.code}
            </span>
            <TaskSteps
              key={task.id}
              task={task}
              flow={taskFlow}
              loaded={flowLoaded}
              failed={flowFailed}
              editable={editable}
              review={reviewReady}
              users={w.users}
              user={user}
              busy={isLoading}
              send={send}
              error={error}
              success={success}
              clear={() => {
                E("");
                S("");
              }}
            />
            <TaskWorkflowPanel task={task} reviewer={reviewer} />
            <div className="task-detail-field">
              <h3>تخصیص به</h3>
              <div className="task-detail-value person-chips">
                <Users size={19} />
                {assignedIds(task).map(personChip)}
              </div>
            </div>
            <div className="task-detail-field">
              <h3>تأییدکننده</h3>
              <div className="task-detail-value">
                {task.approverId ? personChip(task.approverId) : "تعیین نشده"}
              </div>
            </div>
            <div className="task-detail-field">
              <h3>منبع درخواست</h3>
              <div className="task-detail-value">
                <Mail size={17} />
                {task.source || "ثبت نشده"}
              </div>
            </div>
            <div className="task-detail-facts">
              <div>
                <h3>
                  <FolderKanban size={16} />
                  پروژه / برد
                </h3>
                <Link
                  to={task.projectId ? `/projects/${task.projectId}` : "/tasks"}
                >
                  {project?.name || "وظیفه مستقل"}
                </Link>
              </div>
              <div>
                <h3>
                  <CalendarDays size={16} />
                  تاریخ ایجاد
                </h3>
                <span>
                  {task.createdAt ? activityDate(task.createdAt) : "ثبت نشده"}
                </span>
              </div>
              <div>
                <h3>تاریخ شروع</h3>
                <span>{jalali(task.start)}</span>
              </div>
              <div>
                <h3>مهلت انجام</h3>
                <span>{jalali(task.due)}</span>
              </div>
              <div>
                <h3>شرکت / واحد</h3>
                <span>
                  {task.company} / {task.unit}
                </span>
              </div>
              <div>
                <h3>اولویت / برآورد</h3>
                <span>
                  {task.priority} · {fa(task.estimate)} ساعت
                </span>
              </div>
            </div>
            <div className="task-detail-field">
              <h3>توضیحات</h3>
              <p className="task-description">
                {task.description || "توضیحی ثبت نشده است."}
              </p>
            </div>
            <TaskAttachments
              key={task.id}
              attachments={d.attachments || []}
              users={w.users}
            />
            {task.expectedOutput && (
              <div className="task-detail-field">
                <h3>خروجی مورد انتظار</h3>
                <p className="task-description">{task.expectedOutput}</p>
              </div>
            )}
            {task.deliveredOutput && (
              <div className="task-detail-field">
                <h3>خروجی تحویل‌شده</h3>
                <p className="task-description">
                  {task.deliveredOutput} · کیفیت {fa(task.quality)} از ۵
                </p>
              </div>
            )}
            <details className="task-extra-section">
              <summary>زیروظایف</summary>
              {task.parentTaskId && (
                <Link
                  to={`/tasks/${task.parentTaskId}`}
                  className="text-xs text-brand"
                >
                  مشاهده وظیفه والد
                </Link>
              )}
              {editable && (
                <Link
                  className={secondary + " my-3"}
                  to={`/tasks/new?projectId=${task.projectId || ""}&parentTaskId=${task.id}`}
                >
                  افزودن زیروظیفه
                </Link>
              )}
              <TaskTree
                tasks={w.tasks.filter(
                  (item) => item.projectId === task.projectId,
                )}
                users={w.users}
                parentId={task.id}
              />
              {!w.tasks.some((item) => item.parentTaskId === task.id) && (
                <p className="text-sm text-slate-500">
                  هنوز زیروظیفه‌ای ثبت نشده است.
                </p>
              )}
            </details>
            {!!d.extensions.length && (
              <details className="task-extra-section">
                <summary>درخواست‌های تمدید</summary>
                {d.extensions.map(
                  (request: {
                    id: string;
                    reason: string;
                    proposedDue: string;
                    approverId: number;
                    status: string;
                    decisionNote: string;
                  }) => (
                    <article className="activity-bubble" key={request.id}>
                      <p>
                        {request.reason} · {jalali(request.proposedDue)}
                      </p>
                      <p>
                        {
                          (
                            {
                              pending: "در انتظار بررسی",
                              approved: "تأیید شده",
                              rejected: "رد شده",
                            } as Record<string, string>
                          )[request.status]
                        }
                      </p>
                      {request.decisionNote && <p>{request.decisionNote}</p>}
                      {request.status === "pending" &&
                        reviewer &&
                        (user?.role === "Admin" ||
                          user?.id === request.approverId) && (
                          <div className="flex gap-2">
                            <button
                              className={button}
                              disabled={isLoading}
                              onClick={() =>
                                void send(`extensions/${request.id}/decide`, {
                                  accept: true,
                                  note: "تأیید تمدید مهلت",
                                })
                              }
                            >
                              تأیید
                            </button>
                            <button
                              className={secondary}
                              disabled={isLoading}
                              onClick={() =>
                                void send(`extensions/${request.id}/decide`, {
                                  accept: false,
                                  note: "عدم تأیید تمدید",
                                })
                              }
                            >
                              رد درخواست
                            </button>
                          </div>
                        )}
                    </article>
                  ),
                )}
              </details>
            )}
          </section>
          <TaskActivity
            key={task.id}
            task={task}
            users={w.users}
            reports={d.reports || []}
            history={d.history || []}
            attachments={d.attachments || []}
            writable={canParticipate}
          />
        </div>
      </Modal>
    </>
  );
}
