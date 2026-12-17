import { ChevronRight, ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toJalaali } from "jalaali-js";
import {
  months,
  weekdays,
  iso,
  jalali,
  monthDays,
  shiftMonth,
  fa,
} from "../../lib/jalali";
import { can, type RootState, useWorkspaceQuery } from "../../store";
import type { Row } from "./model";
import "../meetings.css";
type Entry = {
  id: string;
  title: string;
  start: string;
  end: string;
  kind: string;
  visit: () => void;
};
export function meetingEvents(rows: Row[], visit: (r: Row) => void): Entry[] {
  return rows
    .filter((r) => r.doc.draft.start)
    .map((r) => {
      const d = r.doc.draft;
      return {
        id: r.id,
        title:
          (r.published ? "" : "پیش‌نویس · ") +
          d.start!.slice(11, 16) +
          " " +
          d.title,
        start: d.start!.slice(0, 10),
        end: (d.end || d.start!).slice(0, 10),
        kind: "جلسه",
        visit: () => visit(r),
      };
    });
}
export function Month({
  events,
  personal = false,
}: {
  events: Entry[];
  personal?: boolean;
}) {
  const [params, update] = useSearchParams();
  const at = params.get("at") || "";
  const [local, setLocal] = useState(() => new Date());
  const day =
    personal &&
    /^(19|20)[0-9]{2}-(0[1-9]|1[012])-(0[1-9]|[12][0-9]|3[01])$/.test(at)
      ? new Date(at + "T12:00:00")
      : local;
  function set(next: Date) {
    if (personal) {
      params.set("at", iso(next));
      update(params, { replace: true });
    } else setLocal(next);
  }

  const j = toJalaali(day),
    days = monthDays(day);
  return (
    <>
      <header className="month-nav">
        <button aria-label="ماه قبل" onClick={() => set(shiftMonth(day, -1))}>
          <ChevronRight size={17} />
        </button>
        <b>
          {months[j.jm - 1]} {fa(j.jy)}
        </b>
        <button aria-label="ماه بعد" onClick={() => set(shiftMonth(day, 1))}>
          <ChevronLeft size={17} />
        </button>
        <button onClick={() => set(new Date())}>امروز</button>
      </header>
      <div className="meet-scroll">
        <div className="meet-month">
          {weekdays.map((w) => (
            <b key={w}>{w}</b>
          ))}
          {Array.from(
            {
              length: Math.ceil(
                (days.length + ((days[0].getDay() + 1) % 7)) / 7,
              ),
            },
            (_, week) => {
              const offset = week * 7 - ((days[0].getDay() + 1) % 7);
              const slots = Array.from(
                { length: 7 },
                (_, i) => days[offset + i],
              );
              const lanes: number[] = [];
              const bars = events
                .map((event) => {
                  const cols = slots.flatMap((date, i) =>
                    date && event.start <= iso(date) && iso(date) <= event.end
                      ? [i]
                      : [],
                  );
                  return { event, cols };
                })
                .filter((b) => b.cols.length)
                .sort(
                  (a, b) =>
                    a.cols[0] - b.cols[0] ||
                    b.cols.length - a.cols.length ||
                    a.event.title.localeCompare(b.event.title, "fa"),
                );
              return (
                <div
                  key={week}
                  className="calendar-week"
                  style={{
                    gridTemplateRows:
                      "28px repeat(" +
                      Math.max(
                        1,
                        ...slots.map(
                          (_, i) =>
                            bars.filter((b) => b.cols.includes(i)).length,
                        ),
                      ) +
                      ",27px) minmax(4px,1fr)",
                  }}
                >
                  {slots.map((date, i) => (
                    <div
                      key={i}
                      style={{ gridColumn: i + 1, gridRow: "1/-1" }}
                      className={
                        !date
                          ? "outside"
                          : iso(date) === iso(new Date())
                            ? "today"
                            : ""
                      }
                    >
                      {date && <b>{fa(offset + i + 1)}</b>}
                    </div>
                  ))}
                  {bars.map(({ event, cols }) => {
                    let lane = lanes.findIndex((last) => last < cols[0]);
                    if (lane < 0) lane = lanes.length;
                    lanes[lane] = cols[cols.length - 1];
                    const label =
                      event.kind +
                      " · " +
                      event.title +
                      " · " +
                      jalali(event.start) +
                      (event.start !== event.end
                        ? " تا " + jalali(event.end)
                        : "");
                    return (
                      <button
                        key={event.kind + event.id}
                        style={{
                          gridColumn: cols[0] + 1 + " / span " + cols.length,
                          gridRow: lane + 2,
                        }}
                        title={label}
                        aria-label={label}
                        data-kind={event.kind}
                        onClick={event.visit}
                      >
                        {event.title}
                      </button>
                    );
                  })}
                </div>
              );
            },
          )}
        </div>
      </div>
    </>
  );
}
export function PersonalCalendar() {
  const { user, token } = useSelector((s: RootState) => s.auth),
    nav = useNavigate();
  const [params, update] = useSearchParams();
  const selected = params.get("kind") || "همه";
  const filter =
    ["جلسه", "پروژه", "وظیفه"].includes(selected) &&
    can(
      user,
      selected === "جلسه"
        ? "meetings.read"
        : selected === "وظیفه"
          ? "tasks.read"
          : "projects.read",
    )
      ? selected
      : "همه";
  function choose(kind: string) {
    params.set("kind", kind);
    update(params, { replace: true });
  }
  const [rows, set] = useState<
      {
        id: string;
        title: string;
        published: boolean;
        company: string;
        start: string;
        end: string | null;
      }[]
    >([]),
    [error, fail] = useState(false);
  const tasks = can(user, "tasks.read"),
    projects = can(user, "projects.read"),
    meetings = can(user, "meetings.read"),
    me = user!.id;
  const { currentData: w, isError } = useWorkspaceQuery(undefined, {
    skip: !tasks && !projects,
    refetchOnMountOrArgChange: true,
  });
  useEffect(() => {
    const c = new AbortController();
    set([]);
    fail(false);
    if (meetings)
      void fetch("/api/meetings/calendar", {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store",
        signal: c.signal,
      })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((items) => {
          if (!c.signal.aborted) set(items);
        })
        .catch(() => {
          if (!c.signal.aborted) fail(true);
        });
    return () => c.abort();
  }, [meetings, token, user?.company, user?.activeRoleName]);
  const events: Entry[] = meetings
    ? rows.map((r) => ({
        id: r.id,
        title:
          (r.published ? "" : "پیش‌نویس · ") +
          r.start.slice(11, 16) +
          " " +
          r.title,
        start: r.start.slice(0, 10),
        end: (r.end || r.start).slice(0, 10),
        kind: "جلسه",
        visit: () =>
          nav(
            "/meetings?company=" +
              encodeURIComponent(r.company) +
              "&meeting=" +
              r.id,
            { state: { fromCalendar: true } },
          ),
      }))
    : [];
  const assigned = new Set<string>();
  if (tasks)
    for (const t of w?.tasks || [])
      if (
        (t.assigneeIds?.length ? t.assigneeIds : [t.assigneeId]).includes(me)
      ) {
        if (t.projectId) assigned.add(t.projectId);
        events.push({
          id: t.id,
          title: t.title,
          start: t.start,
          end: t.due,
          kind: "وظیفه",
          visit: () => nav("/tasks/" + t.id),
        });
      }
  if (projects)
    for (const p of w?.projects || [])
      if (
        [p.managerId, p.requesterId, p.supervisorId].includes(me) ||
        assigned.has(p.id) ||
        w?.managedProjectIds?.includes(p.id) ||
        w?.projectMembers?.some((m) => m.projectId === p.id && m.userId === me)
      )
        events.push({
          id: p.id,
          title: p.name,
          start: p.start,
          end: p.end,
          kind: "پروژه",
          visit: () => nav("/projects/" + p.id),
        });
  return (
    <div className="meet personal-month">
      <header className="meeting-top">
        <h2>تقویم شخصی</h2>
        <div className="meeting-view" role="group" aria-label="نوع رویداد">
          {[
            "همه",
            meetings && "جلسه",
            projects && "پروژه",
            tasks && "وظیفه",
          ].map(
            (x) =>
              x && (
                <button
                  key={x}
                  aria-pressed={filter === x}
                  onClick={() => choose(x)}
                >
                  {x !== "همه" && <i data-kind={x} />}
                  {x === "جلسه"
                    ? "جلسات"
                    : x === "پروژه"
                      ? "پروژه‌ها"
                      : x === "وظیفه"
                        ? "وظایف"
                        : x}
                </button>
              ),
          )}
        </div>
      </header>
      {(error || isError) && <p role="alert">بخشی از رویدادها دریافت نشد.</p>}
      <Month
        personal
        events={events.filter((e) => filter === "همه" || e.kind === filter)}
      />
    </div>
  );
}
