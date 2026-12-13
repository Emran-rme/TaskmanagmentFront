import { useSelector } from "react-redux";
import { can, type RootState } from "../store";
import { notifyError } from "../lib/toasts";
import { exportChart } from "../lib/ganttExport";
import { useProjectWorkspace } from "../lib/useProjectWorkspace";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useWorkspaceQuery } from "../store";
import { Card, input, Loading } from "../components/ui";
import { parse, iso, jalali, shiftMonth } from "../lib/jalali";
export default function Gantt() {
  const { data: w } = useProjectWorkspace(),
    [project, P] = useState(""),
    [scale, S] = useState("week");
  const { token, user } = useSelector((s: RootState) => s.auth);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  if (!w) return <Loading />;
  const tasks = w.tasks.filter(
    (t) => t.status !== "بسته شده" && (!project || t.projectId === project),
  );
  const min = tasks.length
      ? Math.min(...tasks.map((t) => +parse(t.start)))
      : +parse(iso(new Date())),
    max = Math.max(
      ...tasks.map((t) => +parse(t.due) + 86400000),
      min + 86400000 * 7,
    ),
    range = max - min;
  const ticks =
    scale === "day"
      ? Array.from(
          { length: Math.floor(range / 86400000) + 1 },
          (_, i) => min + i * 86400000,
        )
      : scale === "week"
        ? Array.from(
            { length: Math.floor(range / (86400000 * 7)) + 1 },
            (_, i) => min + i * 86400000 * 7,
          )
        : Array.from(
            { length: Math.ceil(range / (86400000 * 28)) + 1 },
            (_, i) => +shiftMonth(new Date(min), i),
          ).filter((date) => date <= max);
  const width = Math.max(900, ticks.length * (scale === "day" ? 88 : 120)),
    row = 68;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <h1 className="text-xl font-bold text-navy dark:text-sky-50">
          نمودار گانت
        </h1>
        <div className="flex flex-wrap gap-2">
          {(["png", "pdf"] as const).map(
            (format) =>
              can(user, "gantt." + format) && (
                <button
                  key={format}
                  disabled={busy || !tasks.length}
                  className="rounded-lg bg-brand px-4 py-2 text-white disabled:opacity-50"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await fetch("/api/gantt/" + format, {
                        headers: { Authorization: "Bearer " + token },
                        cache: "no-store",
                      });
                      if (!res.ok)
                        throw new Error("مجوز خروجی یا نشست را بررسی کنید.");
                      const ids = new Set<string>(await res.json());
                      if (tasks.some((t) => !ids.has(t.id)))
                        throw new Error(
                          "دسترسی وظایف تغییر کرده است. صفحه را تازه کنید.",
                        );
                      await exportChart(
                        format,
                        tasks,
                        w.projects.find((p) => p.id === project)?.name ??
                          (w.projects.length === 1
                            ? w.projects[0].name
                            : "تمام پروژه‌ها"),
                        ticks,
                        min,
                        range,
                      );
                    } catch (e) {
                      notifyError(
                        e instanceof Error ? e.message : "خطا در خروجی",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  خروجی {format.toUpperCase()}
                </button>
              ),
          )}
          <select
            className={input}
            aria-label="پروژه گانت"
            value={project}
            onChange={(e) => P(e.target.value)}
          >
            <option value="">تمام پروژه‌ها</option>
            {w.projects.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="مقیاس گانت"
            className={input}
            value={scale}
            onChange={(e) => S(e.target.value)}
          >
            <option value="week">هفتگی</option>
            <option value="month">ماهانه</option>
          </select>
        </div>
      </div>
      <Card>
        <p className="mb-5 text-xs text-slate-400">
          بازه شروع تا مهلت هر وظیفه؛ بخش پررنگ نشان‌دهنده پیشرفت است.
        </p>
        <div dir="rtl" className="overflow-x-auto pb-2">
          <div className="flex min-w-max flex-row-reverse">
            <div className="shrink-0" style={{ width }}>
              <svg
                className="shrink-0"
                width={width}
                height={60 + tasks.length * row}
                viewBox={"0 0 " + width + " " + (60 + tasks.length * row)}
                role="img"
                aria-label="خط زمانی وظایف"
              >
                {ticks.map((date, i) => {
                  const x = width - ((date - min) / range) * width;
                  return (
                    <g key={i}>
                      <line
                        x1={x}
                        x2={x}
                        y1="35"
                        y2={60 + tasks.length * row}
                        stroke="#e2e8f0"
                        className="dark:stroke-slate-700"
                      />
                      <text
                        x={Math.max(35, Math.min(width - 35, x))}
                        y="20"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                        className="dark:fill-slate-300"
                      >
                        {jalali(iso(new Date(date)))}
                      </text>
                    </g>
                  );
                })}
                {tasks.map((t, i) => {
                  const x = width - ((+parse(t.due) - min) / range) * width,
                    bar = Math.max(
                      5,
                      ((+parse(t.due) - +parse(t.start) + 86400000) / range) *
                        width,
                    );
                  return (
                    <g
                      key={t.id}
                      role="link"
                      tabIndex={0}
                      aria-label={
                        t.title +
                        "؛ " +
                        jalali(t.start) +
                        " تا " +
                        jalali(t.due)
                      }
                      onClick={() => navigate("/tasks/" + t.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          navigate("/tasks/" + t.id);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={64 + i * row}
                        width={bar}
                        height="24"
                        rx="6"
                        fill={!!t.blocker ? "#ffe4e6" : "#ccfbf1"}
                      />
                      <rect
                        x={x}
                        y={64 + i * row}
                        width={(bar * t.progress) / 100}
                        height="24"
                        rx="6"
                        fill={!!t.blocker ? "#f43f5e" : "#008beb"}
                      />
                      <title>{t.title + " " + t.progress + "%"}</title>
                    </g>
                  );
                })}
              </svg>
            </div>
            <div
              className="w-64 sm:w-80 shrink-0 border-r bg-slate-50 dark:bg-slate-900/70 text-right"
              dir="rtl"
            >
              <div className="flex h-12 items-center px-4 py-3 text-xs font-bold">
                عنوان وظیفه
              </div>
              {tasks.map((t) => (
                <Link
                  key={t.id}
                  to={"/tasks/" + t.id}
                  className="flex h-[68px] min-w-0 items-center border-b px-4 text-xs leading-5 whitespace-normal break-words hover:text-brand dark:hover:text-sky-300"
                >
                  {t.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
