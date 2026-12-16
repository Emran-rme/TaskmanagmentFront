import {
  ChevronRight,
  ChevronLeft,
  Users,
  FileText,
  CalendarDays,
  List,
  Search,
  Plus,
  RefreshCw,
  CalendarRange,
} from "lucide-react";
import Modal from "../components/Modal";
import { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createPortal } from "react-dom";
import { can, type RootState } from "../store";
import { notifyError } from "../lib/toasts";
import { toast } from "react-toastify";
import DatePicker from "../components/JalaliDatePicker";
import { jalali } from "../lib/jalali";
import "./meetings.css";

import OrganizationTreeSelect from "../components/OrganizationTreeSelect";
import { normalize } from "../lib/personnel";
import { api, useWorkspaceQuery } from "../store";
import {
  useSearchParams,
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  months,
  weekdays,
  iso,
  monthDays,
  shiftMonth,
  fa,
} from "../lib/jalali";
import { toJalaali } from "jalaali-js";
type Venue = { title: string; address: string };
type Item = {
  id: string;
  title: string;
  presenter: number | null;
  minutes: number | null;
};
type Draft = {
  observer?: number | null;
  guests?: { name: string; mobile: string }[];
  title: string;
  description: string;
  startDay?: string | null;
  endDay?: string | null;
  startClock?: string | null;
  endClock?: string | null;
  start: string | null;
  end: string | null;
  mode: string;
  place: string;
  link: string;
  secretary: number | null;
  members: number[];
  agenda: Item[];
};
type Decision = { id: string; text: string; responsible: number; due: string };
type Minute = { agendaId: string; summary: string; decisions: Decision[] };
type Row = {
  id: string;
  ownerId: number;
  revision: number;
  company: string;
  published: boolean;
  doc: {
    draft: Draft;
    minutes: Minute[];
    signatures: { userId: number; signedAt: string }[];
    history: {
      decisionId: string;
      approved: boolean;
      note: string;
      at: string;
      secretary: number;
    }[];
  };
};
type Data = {
  tree: { id: string; name: string; type: string; parentId?: string | null }[];
  venues: Venue[];
  contacts: Record<
    number,
    { name: string; phone: string; position: string; company: string }
  >;
  items: Row[];
  company: string;
  companies: string[];
  people: Record<number, string>;
};
const modes: Record<string, string> = {
  onsite: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
};
const time = (s: string | null) =>
  s ? jalali(s.slice(0, 10)) + " • " + s.slice(11, 16) : "تعیین نشده";
const stamp = (s: string) => new Date(s).toLocaleString("fa-IR");
const agendaOf = (d: Draft) =>
  d.agenda.length
    ? d.agenda
    : [
        {
          id: "00000000-0000-0000-0000-000000000000",
          title: "جمع‌بندی کلی",
          minutes: null,
          presenter: null,
        },
      ];
function blank(company: string, ownerId: number): Row {
  return {
    company,
    ownerId,
    id: crypto.randomUUID(),
    revision: 0,
    published: false,
    doc: {
      draft: {
        title: "",
        description: "",
        start: null,
        end: null,
        mode: "onsite",
        place: "",
        link: "",
        secretary: ownerId,
        members: [ownerId],
        agenda: [],
      },
      minutes: [],
      signatures: [],
      history: [],
    },
  };
}

export default function Meetings() {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [data, set] = useState<Data>(),
    [row, open] = useState<Row>(),
    [busy, wait] = useState(false),
    [print, report] = useState<Row>();
  const changed = useRef(false);
  const [message, tell] = useState("");
  const [problem, warn] = useState("");
  const [query, search] = useState("");
  const { reportId } = useParams(),
    loc = useLocation(),
    navigate = useNavigate();
  const [calendar, toggle] = useState(false);
  const allow = (key: string) => can(user, "meetings." + key);
  const me = user!.id;
  async function request(url: string, body?: unknown) {
    const res = await fetch("/api/meetings" + url, {
      cache: "no-store",
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const val = await res.json().catch(() => null);
    if (!res.ok || !val)
      throw new Error(
        val?.message ||
          (res.status === 403
            ? "اجازه این عملیات را ندارید."
            : "خطا در دریافت اطلاعات جلسه"),
      );
    const channels = res.headers.get("X-Meeting-Channels");
    if (channels) {
      const off = [
        !channels.includes("sms") && "پیامک",
        !channels.includes("email") && "ایمیل",
      ].filter(Boolean);
      if (off.length)
        warn("کانال غیرفعال در تنظیمات سامانه · " + off.join(" و "));
    }
    return val;
  }
  async function run(fn: () => Promise<void>) {
    warn("");
    tell("");
    wait(true);
    try {
      await fn();
    } catch (err) {
      if (row && !reportId) warn((err as Error).message);
      else notifyError((err as Error).message);
    } finally {
      wait(false);
    }
  }
  async function load(company = "") {
    const next = await request(
      company ? "?company=" + encodeURIComponent(company) : "",
    );
    set(next);
    open(undefined);
  }
  useEffect(() => {
    set(undefined);
    open(undefined);
    const q = new URLSearchParams(loc.search);
    void run(async () => {
      const shared: Row | undefined = reportId
        ? await request("/" + reportId + "/report")
        : undefined;
      const company = shared?.company || q.get("company");
      const next: Data = await request(
        company ? "?company=" + encodeURIComponent(company) : "",
      );
      set(next);
      open(shared || next.items.find((r) => r.id === q.get("meeting")));
    });
  }, [token, user?.company, user?.activeRoleName, reportId, loc.search]);
  useEffect(() => {
    if (print) {
      window.print();
      report(undefined);
    }
  }, [print]);
  if (!data)
    return (
      <button
        disabled={busy}
        onClick={() => (reportId ? navigate("/meetings") : run(() => load()))}
      >
        {busy
          ? "در حال دریافت جلسات…"
          : reportId
            ? "بازگشت به جلسات"
            : "تلاش دوباره"}
      </button>
    );
  const people = data.people;
  const results = data.items.filter(({ doc: { draft: d } }) =>
    normalize(
      [
        d.title,
        d.description,
        d.place,
        d.secretary && people[d.secretary],
        ...d.members.map((i) => people[i]),
      ].join(" "),
    ).includes(normalize(query)),
  );

  const name = (id: number | null) => (id ? people[id] || "کاربر " + id : "—");
  const options = (ids = Object.keys(people).map(Number)) => (
    <>
      <option value="">انتخاب کنید</option>
      {ids.map((id) => (
        <option key={id} value={id}>
          {name(id)}
        </option>
      ))}
    </>
  );
  function action(key: string, body: unknown = {}, publish = false) {
    void run(async () => {
      let saved: Row = row!;
      const post = (k: string, p: unknown) =>
        request(
          "/" +
            saved.id +
            "/" +
            k +
            "?revision=" +
            saved.revision +
            "&company=" +
            encodeURIComponent(saved.company),
          p,
        );
      if (key) {
        saved = await post(key, body);
        open(saved);
      }
      if (publish) {
        saved = await post("publish", {});
        open(saved);
      }

      if (key === "minutes" || publish)
        dispatch(api.util.invalidateTags(["Workspace", "Detail", "Notices"]));
      set({
        ...data!,
        items: [saved, ...data!.items.filter((m) => m.id !== saved.id)],
      });
      changed.current = false;
      tell(publish ? "جلسه منتشر و دعوت‌ها ثبت شد." : "تغییرات ثبت شد.");
    });
  }
  const d = row?.doc.draft;
  const edit = allow("draft"),
    agenda = allow("agenda");
  function back() {
    if (changed.current && !confirm("تغییرات ذخیره نشده است. پنجره بسته شود؟"))
      return;
    changed.current = false;
    tell("");
    warn("");
    if (loc.state?.fromCalendar) navigate(-1);
    else if (reportId || loc.search) navigate("/meetings");
    else open(undefined);
  }
  function share(m: Row) {
    void run(async () => {
      const { path } = await request("/" + m.id + "/share");
      const url = location.origin + path;
      try {
        await navigator.clipboard.writeText(url);
        if (reportId) toast.success("پیوند گزارش برای اعضای مجاز کپی شد.");
        else tell("پیوند گزارش برای اعضای مجاز کپی شد.");
      } catch {
        prompt("پیوند گزارش برای اعضای مجاز", url);
      }
    });
  }
  const show = (m: Row) => {
    const { draft, signatures, minutes, history } = m.doc;
    const complete = signatures.length === draft.members.length;
    return (
      <>
        <h2>{draft.title}</h2>
        <small>شناسه جلسه · {m.id}</small>
        {draft.observer && <p>ناظر · {name(draft.observer)}</p>}
        <p>{draft.description}</p>
        <p>
          {m.company} · {modes[draft.mode]} · {time(draft.start)} تا{" "}
          {draft.end?.slice(11, 16)}
        </p>
        <p>دبیر جلسه · {name(draft.secretary)}</p>
        {draft.mode !== "online" && <p>محل · {draft.place}</p>}
        {draft.mode !== "onsite" && (
          <a href={draft.link} target="_blank" rel="noreferrer">
            {draft.link}
          </a>
        )}
        <h3>
          اعضا و امضاها ({signatures.length} از {draft.members.length})
        </h3>
        <div className="meet-scroll">
          <table>
            <thead>
              <tr>
                <th>عضو</th>
                <th>شرکت</th>
                <th>سمت</th>
                <th>امضا</th>
              </tr>
            </thead>
            <tbody>
              {draft.members.map((id) => {
                const s = signatures.find((x) => x.userId === id);
                return (
                  <tr key={id}>
                    <td>{name(id)}</td>
                    <td>{data.contacts[id]?.company || m.company}</td>
                    <td>{data.contacts[id]?.position}</td>
                    <td>{s ? stamp(s.signedAt) : "در انتظار امضا"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {agendaOf(draft).map((a, i) => {
          const text = minutes.find((x) => x.agendaId === a.id);
          return (
            <article key={a.id}>
              <h3>
                {i + 1}. {a.title}
              </h3>
              <small>
                {a.presenter && "ارائه‌دهنده " + name(a.presenter)}{" "}
                {a.minutes && " · " + a.minutes + " دقیقه"}
              </small>
              <p>{text?.summary || "—"}</p>
              {text?.decisions.map((r) => {
                const updates = history.filter((h) => h.decisionId === r.id),
                  approved = updates.some((h) => h.approved);
                return (
                  <section key={r.id}>
                    <b>{r.text}</b>
                    <p>
                      {name(r.responsible)} · مهلت {jalali(r.due)} ·{" "}
                      {approved ? "تأیید شده" : "باز"}
                    </p>
                    {updates.map((h, j) => (
                      <p key={j}>
                        {stamp(h.at)} · {name(h.secretary)} ·{" "}
                        {h.approved ? "تأیید" : "پیگیری"} · {h.note}
                      </p>
                    ))}
                    {!reportId &&
                      !print &&
                      complete &&
                      !approved &&
                      draft.secretary === me &&
                      (allow("follow") || allow("approve")) && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            action(
                              (
                                e.nativeEvent as SubmitEvent
                              ).submitter!.getAttribute("value")!,
                              {
                                decisionId: r.id,
                                note: new FormData(e.currentTarget).get("note"),
                              },
                            );
                          }}
                        >
                          <input
                            name="note"
                            placeholder="شرح پیگیری یا تأیید"
                          />
                          {allow("follow") && (
                            <button value="follow">ثبت پیگیری</button>
                          )}
                          {allow("approve") && (
                            <button value="approve">تأیید مصوبه</button>
                          )}
                        </form>
                      )}
                  </section>
                );
              })}
            </article>
          );
        })}
      </>
    );
  };
  return (
    <div className="meet">
      {print &&
        createPortal(
          <div className="meet meeting-print">
            <h1>گزارش صورت‌جلسه</h1>
            {show(print)}
          </div>,
          document.body,
        )}
      <fieldset disabled={busy}>
        {!reportId && (
          <>
            <header className="meeting-top">
              <div>
                <h2>جلسات و صورت‌جلسات</h2>
                <small>
                  {data.items.length.toLocaleString("fa-IR")} جلسه ·{" "}
                  {data.items
                    .filter((m) => !m.published)
                    .length.toLocaleString("fa-IR")}{" "}
                  پیش‌نویس
                </small>
              </div>
              {edit && data.company && (
                <button
                  className="primary"
                  onClick={() => open(blank(data.company, me))}
                >
                  <Plus size={16} />
                  جلسه جدید
                </button>
              )}
            </header>
            <div className="meeting-bar">
              <div>
                <CompanyTree
                  data={data}
                  choose={(c) => {
                    search("");
                    void run(() => load(c));
                  }}
                />
              </div>
              <div className="meeting-query">
                <Search size={17} />
                <input
                  aria-label="جستجوی جلسه"
                  type="search"
                  placeholder="جستجوی عنوان، نام عضو یا مکان"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <div
                className="meeting-view"
                role="group"
                aria-label="نمای جلسات"
              >
                <button aria-pressed={!calendar} onClick={() => toggle(false)}>
                  <List size={16} />
                  جدول
                </button>
                <button aria-pressed={calendar} onClick={() => toggle(true)}>
                  <CalendarDays size={16} />
                  تقویم
                </button>
              </div>
              <button
                title="به‌روزرسانی"
                aria-label="به‌روزرسانی"
                onClick={() => run(() => load(data.company))}
              >
                <RefreshCw size={15} />
              </button>
            </div>
            {calendar ? (
              <Month events={meetingEvents(results, open)} />
            ) : !results.length ? (
              <div className="meeting-empty">
                <CalendarRange size={34} />
                <p>
                  {query
                    ? "جلسه‌ای با این مشخصات پیدا نشد."
                    : "در این شرکت هنوز جلسه‌ای برای شما ثبت نشده است."}
                </p>
                {query && (
                  <button onClick={() => search("")}>پاک کردن جستجو</button>
                )}
              </div>
            ) : (
              <div className="meet-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>عنوان و دبیر</th>
                      <th>زمان جلسه</th>
                      <th>وضعیت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <b>{m.doc.draft.title || "بدون عنوان"}</b>
                          <br />
                          <small>
                            {m.doc.draft.secretary
                              ? people[m.doc.draft.secretary]
                              : ""}
                          </small>
                        </td>
                        <td>
                          {time(m.doc.draft.start)} تا{" "}
                          {m.doc.draft.end?.slice(11, 16) || "—"}
                        </td>
                        <td>
                          <span
                            className={
                              m.published
                                ? "meeting-state live"
                                : "meeting-state"
                            }
                          >
                            {m.published ? "تأیید شده" : "پیش‌نویس"}
                          </span>
                        </td>
                        <td>
                          <button onClick={() => open(m)}>مشاهده</button>
                          {allow("report") && (
                            <button
                              disabled={!m.published}
                              onClick={() =>
                                navigate("/meetings/" + m.id + "/report")
                              }
                            >
                              گزارش
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        {row && d && (
          <MeetingWindow
            standalone={!!reportId}
            busy={busy}
            back={back}
            title={
              row.published
                ? "صورت‌جلسه"
                : row.revision
                  ? "ویرایش جلسه"
                  : "ایجاد جلسه"
            }
          >
            <div className="meet-feedback" aria-live="polite">
              {problem && <p role="alert">{problem}</p>}
              {message && <p role="status">{message}</p>}
            </div>
            <fieldset
              disabled={busy}
              key={row.id + ":" + row.revision}
              onChangeCapture={(e) => {
                if ((e.target as HTMLInputElement).type !== "search")
                  changed.current = true;
              }}
            >
              {!row.published ? (
                <Editor
                  {...{ data, row, allow, request, run, action }}
                  touched={() => {
                    changed.current = true;
                  }}
                  warn={warn}
                  tell={tell}
                  cancel={back}
                />
              ) : (
                <>
                  {reportId && <button onClick={back}>بازگشت به جلسات</button>}
                  {allow("share") && allow("report") && (
                    <button onClick={() => share(row)}>اشتراک گزارش</button>
                  )}
                  {allow("report") && (
                    <button
                      onClick={() =>
                        run(async () =>
                          report(await request("/" + row.id + "/report")),
                        )
                      }
                    >
                      چاپ گزارش / PDF
                    </button>
                  )}
                  {show(row)}
                  {!reportId &&
                    allow("sign") &&
                    d.members.includes(me) &&
                    row.doc.minutes.length > 0 &&
                    !row.doc.signatures.some((s) => s.userId === me) && (
                      <button
                        className="primary"
                        onClick={() => {
                          if (
                            confirm(
                              "متن ذخیره‌شده را امضا می‌کنید؟ پس از امضا ویرایش ممکن نیست.",
                            )
                          )
                            action("sign");
                        }}
                      >
                        امضای صورت‌جلسه
                      </button>
                    )}
                  {!reportId &&
                    !row.doc.signatures.length &&
                    allow("minutes") &&
                    (row.ownerId === me || d.secretary === me) && (
                      <Minutes
                        row={row}
                        options={options}
                        warn={warn}
                        save={(m) => action("minutes", m)}
                      />
                    )}
                </>
              )}
            </fieldset>
          </MeetingWindow>
        )}
      </fieldset>
    </div>
  );
}

function MeetingWindow({
  standalone,
  title,
  children,
  busy,
  back,
}: {
  standalone: boolean;
  title: string;
  children: React.ReactNode;
  busy: boolean;
  back: () => void;
}) {
  if (standalone) return <>{children}</>;
  return (
    <Modal title={title} className="meeting-dialog" onClose={back} busy={busy}>
      <div className="meet meet-detail">{children}</div>
    </Modal>
  );
}
function Minutes({
  warn,
  row,
  options,
  save,
}: {
  row: Row;
  options: (ids: number[]) => React.ReactNode;
  warn: (v: string) => void;
  save: (m: Minute[]) => void;
}) {
  const d = row.doc.draft;
  const [list, set] = useState(() =>
    agendaOf(d).map((a) =>
      structuredClone(
        row.doc.minutes.find((m) => m.agendaId === a.id) ??
          ({ agendaId: a.id, summary: "", decisions: [] } as Minute),
      ),
    ),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        for (const m of list)
          for (const r of m.decisions) r.due = String(values.get(r.id) || "");
        if (list.some((m) => m.decisions.some((r) => !r.due)))
          return warn("مهلت هر مصوبه را مشخص کنید.");
        save(list.filter((x) => x.summary.trim() || x.decisions.length));
      }}
    >
      <h2>تدوین صورت‌جلسه</h2>
      {list.map((m, i) => (
        <article key={m.agendaId}>
          <label>
            جمع‌بندی · {agendaOf(d)[i].title}
            <textarea
              value={m.summary}
              onChange={(e) => {
                m.summary = e.target.value;
                set([...list]);
              }}
            />
          </label>
          {m.decisions.map((r, j) => (
            <section key={r.id}>
              <label>
                مصوبه {j + 1}
                <input
                  required
                  value={r.text}
                  onChange={(e) => {
                    r.text = e.target.value;
                    set([...list]);
                  }}
                />
              </label>
              <label>
                مسئول اجرا
                <select
                  required
                  value={r.responsible || ""}
                  onChange={(e) => {
                    r.responsible = +e.target.value;
                    set([...list]);
                  }}
                >
                  {options(d.members)}
                </select>
              </label>
              <DatePicker name={r.id} label="مهلت اجرا" defaultValue={r.due} />
              <button
                type="button"
                onClick={() => {
                  m.decisions.splice(j, 1);
                  set([...list]);
                }}
              >
                حذف مصوبه
              </button>
            </section>
          ))}
          <button
            type="button"
            onClick={() => {
              m.decisions.push({
                id: crypto.randomUUID(),
                text: "",
                responsible: 0,
                due: "",
              });
              set([...list]);
            }}
          >
            ＋ افزودن مصوبه
          </button>
        </article>
      ))}
      <button className="primary">ثبت صورت‌جلسه و ایجاد وظایف مصوبات</button>
    </form>
  );
}

function CompanyTree({
  data,
  choose,
}: {
  data: Data;
  choose: (company: string) => void;
}) {
  const nodes = data.tree?.length
    ? data.tree
    : data.companies.map((name) => ({ name, id: name, type: "شرکت تابعه" }));
  return (
    <OrganizationTreeSelect
      nodes={nodes}
      allowedIds={nodes.map((n) => n.id)}
      label="شرکت"
      name="company"
      value={data.company}
      onChange={(c) => c && choose(c)}
    />
  );
}
function Finder({
  label,
  data,
  pick,
  value,
  exclude = [],
}: {
  label: string;
  data: Data;
  pick: (id: number) => void;
  value?: number | null;
  exclude?: number[];
}) {
  const [q, set] = useState("");
  const results = Object.entries(data.contacts)
    .filter(
      ([id, c]) =>
        !exclude.includes(+id) &&
        normalize(c.name + " " + c.position).includes(normalize(q)),
    )
    .slice(0, 20);
  return (
    <div>
      <b>
        {label} {value ? data.people[value] : ""}
      </b>
      <input
        type="search"
        placeholder="جستجو با نام یا سمت"
        aria-label={label}
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {q.trim() && (
        <div className="meet-results">
          {results.length
            ? results.map(([id, c]) => (
                <button
                  key={id}
                  onClick={() => {
                    set("");
                    pick(+id);
                  }}
                >
                  {c.name} · {c.position} · {c.company}
                </button>
              ))
            : "نتیجه‌ای پیدا نشد"}
        </div>
      )}
    </div>
  );
}
function Editor({
  touched,
  warn,
  tell,
  row,
  data,
  allow,
  request,
  run,
  action,
  cancel,
}: {
  row: Row;
  data: Data;
  allow: (key: string) => boolean;
  request: (url: string, body?: unknown) => Promise<any>;
  run: (fn: () => Promise<void>) => Promise<void>;
  action: (key: string, body?: unknown, publish?: boolean) => void;
  touched: () => void;
  warn: (v: string) => void;
  tell: (v: string) => void;
  cancel: () => void;
}) {
  const [step, chooseStep] = useState(0);
  const [d, set] = useState(row.doc.draft),
    [dirty, mark] = useState(false);
  const [day, date] = useState(
    d.start?.slice(0, 10) ||
      d.startDay ||
      d.end?.slice(0, 10) ||
      d.endDay ||
      "",
  );
  const [from, startAt] = useState(
      (d.start?.slice(11) || d.startClock || "").slice(0, 5),
    ),
    [to, endAt] = useState((d.end?.slice(11) || d.endClock || "").slice(0, 5));
  const [venue, addVenue] = useState(false),
    [venues, rooms] = useState(data.venues),
    [title, room] = useState(""),
    [address, addr] = useState(""),
    [company, selectCompany] = useState(data.company);
  const [guest, changeGuest] = useState({ name: "", mobile: "" });
  const empty = () =>
    ({
      id: crypto.randomUUID(),
      title: "",
      presenter: null,
      minutes: null,
    }) as Item;
  const [item, change] = useState<Item>(empty);
  const edit = allow("draft"),
    agenda = allow("agenda");
  function patch(p: Partial<Draft>) {
    touched();
    set({ ...d, ...p });
    mark(true);
  }
  const start = day && from ? day + "T" + from + ":00" : null,
    end = day && to ? day + "T" + to + ":00" : null;
  const minutes = (v: string) =>
    Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
  const duration = minutes(to) - minutes(from);
  const total = d.agenda.reduce((n, a) => n + (a.minutes || 0), 0);
  const attendees = Array.from(
    new Set(
      [
        ...d.members,
        d.secretary,
        d.observer,
        ...d.agenda.map((x) => x.presenter),
      ].filter((x): x is number => !!x),
    ),
  );
  const guests = d.guests || [];
  const available = async (userId: number) => {
    if (!start || !end || duration <= 0)
      throw Error("ابتدا تاریخ و ساعت معتبر جلسه را مشخص کنید.");
    await request("/availability", {
      company: data.company,
      meetingId: row.id,
      start,
      end,
      userId,
    });
  };
  function choose(id: number, kind: "secretary" | "observer" | "members") {
    void run(async () => {
      await available(id);
      patch(
        kind === "members" ? { members: [...d.members, id] } : { [kind]: id },
      );
    });
  }
  function move(i: number, offset: number) {
    const a = [...d.agenda];
    a.splice(i + offset, 0, ...a.splice(i, 1));
    patch({ agenda: a });
  }
  const fmt = (v: Venue) => v.title + " — " + v.address;
  const places = Array.from(
    new Set([...venues.map(fmt), d.place].filter(Boolean)),
  );
  const overflow = !!(from && to && (duration <= 0 || total > duration));
  return (
    <>
      <div className="meeting-context">
        <span>{row.company}</span>
        <em>پیش‌نویس</em>
      </div>
      <div
        className="meeting-view editor-steps"
        role="group"
        aria-label="بخش‌های جلسه"
      >
        <button aria-pressed={step === 0} onClick={() => chooseStep(0)}>
          <CalendarDays size={16} />
          مشخصات
        </button>
        <button aria-pressed={step === 1} onClick={() => chooseStep(1)}>
          <Users size={16} />
          مدعوین <small>{fa(attendees.length + guests.length)}</small>
        </button>
        <button aria-pressed={step === 2} onClick={() => chooseStep(2)}>
          <FileText size={16} />
          دستور جلسه <small>{fa(d.agenda.length)}</small>
        </button>
      </div>
      <fieldset disabled={!edit} hidden={step !== 0}>
        <label>
          عنوان جلسه
          <input
            value={d.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <div className="meet-three meeting-date">
          <div>
            تاریخ جلسه
            <DatePicker
              name="day"
              defaultValue={day}
              onChange={(v) => {
                touched();
                date(v);
                mark(true);
              }}
            />
          </div>
          <label>
            از ساعت
            <input
              type="time"
              value={from}
              onChange={(e) => {
                startAt(e.target.value);
                mark(true);
              }}
            />
          </label>
          <label>
            تا ساعت
            <input
              type="time"
              value={to}
              onChange={(e) => {
                endAt(e.target.value);
                mark(true);
              }}
            />
          </label>
        </div>
        <label>
          شرح جلسه
          <textarea
            value={d.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <div className="meeting-grid">
          <Finder
            label="دبیر جلسه"
            data={data}
            value={d.secretary}
            pick={(id) => choose(id, "secretary")}
          />
          <div>
            <Finder
              label="ناظر جلسه"
              data={data}
              value={d.observer}
              pick={(id) => choose(id, "observer")}
            />
            {d.observer && (
              <button onClick={() => patch({ observer: null })}>
                حذف ناظر
              </button>
            )}
          </div>
        </div>
        <h3>شیوه برگزاری</h3>
        <div className="meeting-time">
          {Object.entries(modes).map(([key, label]) => (
            <label key={key}>
              <input
                type="radio"
                name="mode"
                checked={d.mode === key}
                onChange={() => patch({ mode: key })}
              />{" "}
              {label}
            </label>
          ))}
        </div>
        {d.mode !== "online" && (
          <>
            <label>
              محل برگزاری
              <select
                value={d.place}
                onChange={(e) => patch({ place: e.target.value })}
              >
                <option value="">انتخاب محل</option>
                {places.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {allow("venues") && (
              <button onClick={() => addVenue(!venue)}>＋ افزودن مکان</button>
            )}
            {venue && (
              <section>
                <label>
                  عنوان مکان
                  <input value={title} onChange={(e) => room(e.target.value)} />
                </label>
                شرکت
                <CompanyTree
                  data={{ ...data, company }}
                  choose={selectCompany}
                />
                <label>
                  نشانی
                  <input
                    value={address}
                    onChange={(e) => addr(e.target.value)}
                  />
                </label>
                <button
                  onClick={() =>
                    run(async () => {
                      const v = await request("/venues", {
                        company,
                        title,
                        address,
                      });
                      if (company === data.company) {
                        rooms([...venues, v]);
                        patch({ place: fmt(v) });
                      }
                      tell("مکان در " + company + " ثبت شد");
                      addVenue(false);
                      room("");
                      addr("");
                    })
                  }
                >
                  ثبت مکان
                </button>
              </section>
            )}
          </>
        )}
        {d.mode !== "onsite" && (
          <label>
            پیوند جلسه
            <input
              dir="ltr"
              type="url"
              value={d.link}
              onChange={(e) => patch({ link: e.target.value })}
            />
          </label>
        )}
      </fieldset>
      <fieldset disabled={!edit} hidden={step !== 1}>
        <h3>
          مدعوین · {(attendees.length + guests.length).toLocaleString("fa-IR")}{" "}
          نفر
        </h3>
        <Finder
          label="افزودن مدعو"
          data={data}
          exclude={attendees}
          pick={(id) => choose(id, "members")}
        />
        <div className="meet-scroll">
          <table>
            <thead>
              <tr>
                {["نام و نام خانوادگی", "شرکت", "سمت", "تلفن", "عضویت"].map(
                  (t) => (
                    <th key={t}>{t}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {attendees.map((id) => {
                const c = data.contacts[id];
                return (
                  <tr key={id}>
                    <td>{data.people[id] || id}</td>
                    <td>{c?.company}</td>
                    <td>{c?.position}</td>
                    <td dir="ltr">{c?.phone}</td>
                    <td>
                      {id === d.secretary ? (
                        "دبیر"
                      ) : id === d.observer ? (
                        "ناظر"
                      ) : d.agenda.some((a) => a.presenter === id) ? (
                        "ارائه‌دهنده"
                      ) : (
                        <button
                          onClick={() =>
                            patch({
                              members: d.members.filter((i) => i !== id),
                            })
                          }
                        >
                          حذف
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {guests.map((g) => (
                <tr key={g.mobile}>
                  <td>{g.name}</td>
                  <td>بیرون سازمان</td>
                  <td>—</td>
                  <td>{g.mobile}</td>
                  <td>
                    <button
                      onClick={() =>
                        patch({ guests: guests.filter((x) => x !== g) })
                      }
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {allow("external") && (
          <details>
            <summary>＋ مهمان بیرون سازمان</summary>
            <p>
              اطلاعات مهمان در پیش‌نویس تا ۷ روز نگهداری می‌شود. پس از تأیید فقط
              پیامک ارسال می‌شود.
            </p>
            <div className="meet-three">
              <input
                aria-label="نام مهمان"
                placeholder="نام و نام خانوادگی"
                value={guest.name}
                onChange={(e) =>
                  changeGuest({ ...guest, name: e.target.value })
                }
              />
              <input
                placeholder="09xxxxxxxxx"
                aria-label="موبایل مهمان"
                dir="ltr"
                value={guest.mobile}
                onChange={(e) =>
                  changeGuest({
                    ...guest,
                    mobile: e.target.value.replace(/[۰-۹٠-٩]/g, (c) =>
                      String(c.charCodeAt(0) % 16),
                    ),
                  })
                }
              />
              <button
                onClick={() => {
                  if (
                    !guest.name.trim() ||
                    !/^09[0-9]{9}$/.test(guest.mobile) ||
                    guests.some((g) => g.mobile === guest.mobile)
                  )
                    return warn("نام و شماره معتبر و غیرتکراری وارد کنید.");
                  patch({ guests: [...guests, guest] });
                  changeGuest({ name: "", mobile: "" });
                }}
              >
                افزودن مهمان
              </button>
            </div>
          </details>
        )}
      </fieldset>
      <div hidden={step !== 2}>
        <h3>
          بندهای دستور جلسه · {total} دقیقه{" "}
          {from && to && duration > 0 ? "از " + duration : ""}
        </h3>
        {overflow && (
          <p role="alert">
            ساعت پایان باید بعد از شروع و مدت جلسه حداقل برابر مجموع زمان بندها
            باشد.
          </p>
        )}
        <div className="meet-scroll">
          <table>
            <thead>
              <tr>
                <th>عنوان بند</th>
                <th>مسئول</th>
                <th>دقیقه</th>
                <th>ترتیب و ویرایش</th>
              </tr>
            </thead>
            <tbody>
              {d.agenda.map((a, i) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td>{a.presenter && data.people[a.presenter]}</td>
                  <td>{a.minutes}</td>
                  <td>
                    {agenda && (
                      <>
                        <button disabled={!i} onClick={() => move(i, -1)}>
                          ↑
                        </button>
                        <button
                          disabled={i === d.agenda.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          ↓
                        </button>
                        <button onClick={() => change(a)}>ویرایش</button>
                        <button
                          onClick={() => {
                            patch({ agenda: d.agenda.filter((x) => x !== a) });
                            if (item.id === a.id) change(empty());
                          }}
                        >
                          حذف
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {agenda && (
          <section>
            <div className="meet-three">
              <label>
                عنوان بند
                <input
                  value={item.title}
                  onChange={(e) => change({ ...item, title: e.target.value })}
                />
              </label>
              <Finder
                label="مسئول ارائه"
                data={data}
                pick={(id) => change({ ...item, presenter: id })}
                value={item.presenter}
              />
              <label>
                زمان تقریبی (دقیقه)
                <input
                  type="number"
                  min="1"
                  value={item.minutes || ""}
                  onChange={(e) =>
                    change({ ...item, minutes: +e.target.value })
                  }
                />
              </label>
            </div>
            <button
              onClick={() =>
                run(async () => {
                  if (
                    !item.title.trim() ||
                    !item.presenter ||
                    !item.minutes ||
                    item.minutes < 1 ||
                    !Number.isInteger(item.minutes)
                  )
                    throw Error("عنوان، مسئول و زمان بند را مشخص کنید.");
                  const old = d.agenda.find((a) => a.id === item.id);
                  if (
                    !from ||
                    !to ||
                    total - (old?.minutes || 0) + item.minutes > duration
                  )
                    throw Error(
                      "زمان بند از ظرفیت جلسه بیشتر است یا ساعت تعیین نشده است.",
                    );
                  await available(item.presenter);
                  patch({
                    agenda: old
                      ? d.agenda.map((a) => (a === old ? item : a))
                      : [...d.agenda, item],
                  });
                  change(empty());
                })
              }
            >
              {d.agenda.some((a) => a.id === item.id)
                ? "ثبت ویرایش"
                : "＋ افزودن بند"}
            </button>
          </section>
        )}
      </div>
      {overflow && step !== 2 && (
        <p role="alert">
          ساعت پایان و مجموع زمان بندهای دستور جلسه را بررسی کنید.
        </p>
      )}
      <aside>
        ذخیره پیش‌نویس دعوتی ارسال نمی‌کند. برای تأیید ابتدا تغییرات را ذخیره
        کنید.
      </aside>
      <div className="meeting-actions">
        {(edit || agenda) && (
          <button
            disabled={overflow}
            onClick={() =>
              edit
                ? action("draft", {
                    ...d,
                    start,
                    end,
                    startDay: day || null,
                    endDay: null,
                    startClock: from ? from + ":00" : null,
                    endClock: to ? to + ":00" : null,
                  })
                : action("agenda", d.agenda)
            }
          >
            ذخیره پیش‌نویس
          </button>
        )}
        {allow("publish") && (
          <button
            className="primary"
            disabled={!row.revision || dirty}
            onClick={() =>
              confirm("جلسه تأیید و دعوت‌ها ارسال شوند؟") &&
              action("", {}, true)
            }
          >
            تأیید و ارسال دعوت
          </button>
        )}
        <button onClick={cancel}>بستن</button>
      </div>
    </>
  );
}
type Entry = {
  id: string;
  title: string;
  start: string;
  end: string;
  kind: string;
  visit: () => void;
};
function meetingEvents(rows: Row[], visit: (r: Row) => void): Entry[] {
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
function Month({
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
