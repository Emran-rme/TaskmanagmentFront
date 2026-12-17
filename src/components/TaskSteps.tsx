import { useState } from "react";
import {
  Check,
  FileText,
  Send,
  Paperclip,
  CalendarClock,
  AlertCircle,
} from "lucide-react";
import { type Task, type User } from "../lib/types";
import { workPhase, phaseLabels } from "../lib/workPhase";
import { type TaskFlow } from "../lib/workflows";
import { rejectionRequest } from "../lib/deliveryReview";
import { fa, iso, parse, jalali } from "../lib/jalali";
import { Field, input, button, secondary } from "./ui";
import PersonPicker from "./PersonPicker";
import JalaliDatePicker from "./JalaliDatePicker";

type Props = {
  task: Task;
  flow: TaskFlow | null | undefined;
  loaded: boolean;
  failed: boolean;
  editable: boolean;
  review: boolean;
  users: User[];
  user: User | null;
  busy: boolean;
  send: (
    url: string,
    body: unknown,
    method?: string,
    message?: string,
  ) => Promise<boolean>;
  error: string;
  success: string;
  clear: () => void;
};
type Operation = "progress" | "delivery" | "extension" | "file" | "review";
const operations = [
  ["progress", "گزارش پیشرفت", FileText],
  ["delivery", "تحویل نهایی", Send],
  ["extension", "تمدید مهلت", CalendarClock],
  ["file", "پیوست", Paperclip],
  ["review", "بررسی تحویل", Check],
] as const;
const actionNames: Record<Operation, string> = {
  progress: "ثبت گزارش",
  delivery: "ارسال برای تأیید",
  review: "تأیید و تکمیل",
  extension: "ثبت درخواست تمدید",
  file: "بارگذاری فایل",
};

export default function TaskSteps({
  task,
  flow,
  loaded,
  failed,
  editable,
  review,
  user,
  users,
  busy,
  send,
  error,
  success,
  clear,
}: Props) {
  const [selected, select] = useState<Operation | null>(null);
  const [blocked, setBlocked] = useState(!!task.blocker);
  const [reject, setReject] = useState(false);
  const [report, setReport] = useState("");
  const [output, setOutput] = useState(task.deliveredOutput || "");
  const [progress, setProgress] = useState(String(Math.min(task.progress, 99)));
  const [reason, setReason] = useState("");
  const [blocker, setBlocker] = useState(task.blocker || "");
  const phase = workPhase(task, flow);
  const working = phase === "new" || phase === "working" || phase === "blocked";
  const approver = users.find((u) => u.id === task.approverId);
  const available = operations.filter(([key]) => {
    if (!editable || !loaded) return false;
    if (key === "review") return review;
    if (key === "progress" || key === "delivery") return working;
    return true;
  });
  const active = available.some(([op]) => op === selected)
    ? selected
    : review
      ? "review"
      : working && editable && loaded
        ? "progress"
        : null;
  const step =
    phase === "closed"
      ? 3
      : phase === "review"
        ? 2
        : active === "delivery"
          ? 1
          : 0;
  const choose = (op: Operation) => {
    clear();
    select(op);
  };
  const url = "tasks/" + task.id;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !active ||
      busy ||
      !editable ||
      !loaded ||
      !available.some(([op]) => op === active)
    )
      return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const version = task.version;
    const file = data.get("file") as File | null;
    if (active === "progress") {
      const ok = await send(
        url + "/progress",
        {
          progress: Number(progress),
          status: data.get("status"),
          action: report.trim(),
          blocked,
          blocker: blocked ? blocker.trim() : "",
          version,
        },
        "POST",
        blocked ? "گزارش و مانع ثبت شد." : "گزارش پیشرفت ثبت شد.",
      );
      if (ok) {
        setReport("");
        if (!blocked) setBlocker("");
        if (
          (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "value",
          ) === "continue"
        ) {
          setOutput((old) => old || report.trim());
          select("delivery");
        }
      }
      return;
    }
    if (active === "extension" || active === "file") {
      if (active === "extension") {
        const ok = await send(
          url + "/extensions",
          {
            proposedDue: data.get("proposedDue"),
            approverId: Number(data.get("approverId")),
            reason: data.get("reason"),
          },
          "POST",
          "درخواست تمدید ثبت شد.",
        );
        if (!ok) return;
      }
      if (file?.size) {
        const body = new FormData();
        body.append("file", file);
        const ok = await send(
          url + "/files",
          body,
          "POST",
          active === "file"
            ? "فایل بارگذاری شد."
            : "درخواست تمدید و پیوست ثبت شدند.",
        );
        if (!ok) {
          if (active === "extension") select("file");
          return;
        }
      }
      form.reset();
      select(null);
      return;
    }
    if (active === "review" && reject) {
      const req = rejectionRequest(
        task.id,
        flow?.enabled === true && flow.stage === "approval",
        reason,
        task.progress,
        version,
      );
      if (
        await send(req.url, req.body, "POST", "خروجی برای اصلاح برگشت داده شد.")
      ) {
        setReason("");
        setReject(false);
        select(null);
      }
      return;
    }
    const accept = active === "review";
    const ok = await send(
      url + "/deliver",
      {
        output:
          accept && task.deliveredOutput ? task.deliveredOutput : output.trim(),
        quality: Number(data.get("quality")),
        accept,
        version,
      },
      "POST",
      accept ? "تأیید تحویل ثبت شد." : "خروجی برای بررسی ارسال شد.",
    );
    if (ok) {
      select(null);
      setBlocked(false);
      setBlocker("");
    }
  }
  return (
    <section
      aria-label="مراحل انجام وظیفه"
      className="my-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">
          {failed
            ? "خطا در دریافت گردش‌کار"
            : loaded
              ? phaseLabels[phase]
              : "در حال بررسی وضعیت…"}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-300">
          مهلت {jalali(task.due)} · {fa(task.progress)}٪
        </span>
      </div>
      <ol className="flex items-start" aria-label="مسیر تحویل">
        {["گزارش کار", "تحویل", "بررسی", "تکمیل"].map((label, index) => {
          const done = phase === "closed" || index < step;
          const current = index === step && !done;
          return (
            <li
              key={label}
              aria-current={current ? "step" : undefined}
              className="relative flex flex-1 flex-col items-center gap-1 text-xs"
            >
              {index < 3 && (
                <span
                  aria-hidden
                  className={
                    "absolute right-1/2 top-3.5 h-0.5 w-full " +
                    (done ? "bg-teal-500" : "bg-slate-200 dark:bg-slate-700")
                  }
                />
              )}
              <span
                className={
                  "relative grid h-7 w-7 place-items-center rounded-full font-bold " +
                  (done
                    ? "bg-teal-600 text-white"
                    : current
                      ? "bg-sky-700 text-white ring-4 ring-sky-100 dark:ring-sky-900"
                      : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400")
                }
              >
                {done ? <Check size={15} /> : fa(index + 1)}
              </span>
              <span
                className={
                  current
                    ? "font-bold text-sky-800 dark:text-sky-300"
                    : "text-slate-600 dark:text-slate-300"
                }
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      {phase === "review" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          در انتظار بررسی {approver?.name || "تأییدکننده"}
          {!review && task.deliveredOutput && (
            <span className="block whitespace-pre-wrap break-words pt-2">
              {task.deliveredOutput}
            </span>
          )}
        </p>
      )}
      {phase === "blocked" && (
        <p className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
          <AlertCircle size={16} />
          {task.blocker}
        </p>
      )}
      {error && (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-teal-700 dark:text-teal-300">
          {success}
        </p>
      )}
      {available.length > 0 && (
        <div
          role="group"
          aria-label="عملیات وظیفه"
          className="flex flex-wrap gap-1 border-t border-slate-200 pt-3 dark:border-slate-700"
        >
          {available.map(([key, label, Icon]) => (
            <button
              type="button"
              disabled={busy}
              key={key}
              aria-pressed={active === key}
              onClick={() => choose(key)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 aria-pressed:bg-sky-100 aria-pressed:font-bold aria-pressed:text-sky-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:aria-pressed:bg-sky-950 dark:aria-pressed:text-sky-200"
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
      {active && (
        <form key={active} onSubmit={submit}>
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-3 sm:grid-cols-2"
          >
            {active === "progress" ? (
              <>
                <div className="sm:col-span-2">
                  <Field label="گزارش کار انجام‌شده">
                    <textarea
                      className={input}
                      rows={3}
                      name="action"
                      value={report}
                      onChange={(e) => setReport(e.target.value)}
                      required
                    />
                  </Field>
                </div>
                <Field label="پیشرفت (۰ تا ۹۹٪)">
                  <input
                    className={input}
                    type="number"
                    min={0}
                    max={99}
                    name="progress"
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    required
                  />
                </Field>
                <Field label="وضعیت">
                  <select
                    name="status"
                    className={input}
                    defaultValue="در حال انجام"
                  >
                    <option>در حال انجام</option>
                    <option>جدید</option>
                  </select>
                </Field>
                <label className="flex items-center gap-2 text-xs sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={blocked}
                    onChange={(e) => setBlocked(e.target.checked)}
                    className="h-4 w-4 accent-sky-700"
                  />
                  مانع دارم
                </label>
                {blocked && (
                  <div className="sm:col-span-2">
                    <Field label="شرح مانع">
                      <textarea
                        required
                        className={input}
                        value={blocker}
                        onChange={(e) => setBlocker(e.target.value)}
                      />
                    </Field>
                  </div>
                )}
              </>
            ) : active === "extension" ? (
              <>
                <Field label="مهلت پیشنهادی">
                  <JalaliDatePicker
                    required
                    name="proposedDue"
                    defaultValue={iso(
                      new Date(+parse(task.due) + 86400000 * 7),
                    )}
                  />
                </Field>
                <PersonPicker
                  label="تأییدکننده"
                  name="approverId"
                  users={users.filter((u) =>
                    user?.role === "Admin"
                      ? ["Admin", "Manager"].includes(u.role) ||
                        u.id === task.approverId
                      : u.id === task.approverId,
                  )}
                  defaultValue={task.approverId}
                />
                <Field label="علت تمدید">
                  <textarea className={input} name="reason" required rows={3} />
                </Field>
                <Field label="پیوست درخواست">
                  <input className={input} name="file" type="file" />
                </Field>
              </>
            ) : active === "file" ? (
              <div className="sm:col-span-2">
                <Field label="پیوست (تا ۲۰ مگابایت)">
                  <input type="file" name="file" required className={input} />
                </Field>
              </div>
            ) : (
              <>
                <div className="sm:col-span-2">
                  {task.expectedOutput && (
                    <p className="mb-2 break-words text-xs text-slate-600 dark:text-slate-300">
                      خروجی مورد انتظار · {task.expectedOutput}
                    </p>
                  )}
                  <Field
                    label={
                      active === "review" ? "گزارش تحویل" : "شرح خروجی نهایی"
                    }
                  >
                    <textarea
                      name="output"
                      required={active !== "review" || !reject}
                      rows={4}
                      readOnly={active === "review" && !!task.deliveredOutput}
                      value={
                        active === "review" && task.deliveredOutput
                          ? task.deliveredOutput
                          : output
                      }
                      onChange={(e) => setOutput(e.target.value)}
                      className={input}
                    />
                  </Field>
                </div>
                {active === "review" && (
                  <div className="flex flex-wrap gap-4 sm:col-span-2">
                    {[false, true].map((value) => (
                      <label
                        key={String(value)}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="radio"
                          name="decision"
                          checked={reject === value}
                          onChange={() => setReject(value)}
                        />
                        {value ? "برگشت برای اصلاح" : "تأیید خروجی"}
                      </label>
                    ))}
                  </div>
                )}
                {active === "review" && reject ? (
                  <div className="sm:col-span-2">
                    <Field label="علت برگشت">
                      <textarea
                        required
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={1500}
                        className={input}
                      />
                    </Field>
                  </div>
                ) : (
                  <Field
                    label={
                      active === "review"
                        ? "کیفیت خروجی"
                        : "ارزیابی خودم از خروجی"
                    }
                  >
                    <select
                      name="quality"
                      className={input}
                      defaultValue={task.quality || 4}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {fa(n)} از ۵
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {active === "delivery" && (
                  <div className="self-end py-2 text-xs">
                    تأییدکننده · {approver?.name || "تعیین نشده"}
                  </div>
                )}
              </>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                className={button}
                disabled={
                  busy ||
                  (active === "progress" &&
                    (!report.trim() || (blocked && !blocker.trim()))) ||
                  (active === "delivery" && !output.trim()) ||
                  (active === "review" && reject && !reason.trim())
                }
              >
                {busy
                  ? "در حال ثبت…"
                  : active === "review" && reject
                    ? "برگشت برای اصلاح"
                    : actionNames[active]}
              </button>
              {active === "progress" && !blocked && (
                <button
                  value="continue"
                  className={secondary}
                  disabled={!report.trim()}
                >
                  ثبت و ادامه به تحویل
                </button>
              )}
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
