import {
  CalendarDays,
  List,
  Search,
  Plus,
  RefreshCw,
  CalendarRange,
  Share2,
  Printer,
} from "lucide-react";
import Modal from "../components/Modal";
import { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createPortal } from "react-dom";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { api, can, type RootState } from "../store";
import { notifyError } from "../lib/toasts";
import { toast } from "react-toastify";
import { jalali } from "../lib/jalali";
import { normalize } from "../lib/personnel";
import { newMeeting } from "../lib/meetingDraft";
import {
  meetingStage,
  type MeetingAction,
  type Data,
  type Row,
} from "./meetings/model";
import { Editor, CompanyTree } from "./meetings/Editor";
import { Minutes } from "./meetings/Minutes";
import { MeetingRecord } from "./meetings/MeetingRecord";
import { Month, meetingEvents } from "./meetings/Calendar";
export default function Meetings() {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [data, set] = useState<Data>(),
    [row, open] = useState<Row>(),
    [busy, wait] = useState(false),
    [print, report] = useState<Row>();
  const [editing, setEditing] = useState(false);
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
  async function request<T = unknown>(url: string, body?: unknown): Promise<T> {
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
    const next = await request<Data>(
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
        ? await request<Row>("/" + reportId + "/report")
        : undefined;
      const company = shared?.company || q.get("company");
      const next: Data = await request<Data>(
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
  function action(key: MeetingAction, body: unknown = {}) {
    if (!row || !data) return;
    const { id, revision, company } = row;
    const params = new URLSearchParams({ revision: String(revision), company });
    void run(async () => {
      const saved = await request<Row>(
        "/" + id + "/" + key + "?" + params,
        body,
      );
      setEditing(false);
      open(saved);
      const publish = key === "publish";
      if (
        key === "minutes" ||
        key === "request-signatures" ||
        publish ||
        editing
      )
        dispatch(api.util.invalidateTags(["Workspace", "Detail", "Notices"]));
      set({
        ...data,
        items: [saved, ...data.items.filter((m) => m.id !== saved.id)],
      });
      changed.current = false;
      tell(
        key === "request-signatures"
          ? "درخواست امضا برای اعضا ثبت شد."
          : publish
            ? "جلسه منتشر و دعوت‌ها ثبت شد."
            : "تغییرات ثبت شد.",
      );
    });
  }
  function confirmSignature(key: "sign" | "request-signatures") {
    if (changed.current) return warn("ابتدا تغییرات صورت‌جلسه را ذخیره کنید.");
    const question =
      key === "sign"
        ? "صورت‌جلسه را امضا می‌کنید؟ پس از امضا ویرایش ممکن نیست."
        : "صورت‌جلسه برای امضای همه اعضا ارسال شود؟";
    if (confirm(question)) action(key);
  }
  const d = row?.doc.draft;
  const edit = allow("draft");
  function back() {
    if (changed.current && !confirm("تغییرات ذخیره نشده است. پنجره بسته شود؟"))
      return;
    changed.current = false;
    tell("");
    warn("");
    if (editing) {
      setEditing(false);
      return;
    }
    if (loc.state?.fromCalendar) navigate(-1);
    else if (reportId || loc.search) navigate("/meetings");
    else open(undefined);
  }
  function share(m: Row) {
    void run(async () => {
      const { path } = await request<{ path: string }>("/" + m.id + "/share");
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
  return (
    <div className="meet">
      {print &&
        createPortal(
          <div className="meet meeting-print">
            <h1>گزارش صورت‌جلسه</h1>
            <MeetingRecord
              meeting={print}
              readOnly
              {...{ data, me, allow, action }}
            />
          </div>,
          document.body,
        )}
      <fieldset disabled={busy}>
        {!reportId && (
          <>
            <header className="meeting-top">
              <div>
                <h2>مدیریت جلسات</h2>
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
                  onClick={() =>
                    open(
                      newMeeting(data.company, me, can(user, "system.admin")),
                    )
                  }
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
              <div className="meet-scroll meeting-list">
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
                          {m.doc.draft.start ? (
                            <span className="meeting-schedule">
                              <bdi dir="ltr">
                                {jalali(m.doc.draft.start.slice(0, 10))}
                              </bdi>
                              <span>
                                از{" "}
                                <bdi dir="ltr">
                                  {m.doc.draft.start.slice(11, 16)}
                                </bdi>{" "}
                                تا{" "}
                                <bdi dir="ltr">
                                  {m.doc.draft.end?.slice(11, 16) || "—"}
                                </bdi>
                              </span>
                            </span>
                          ) : (
                            "تعیین نشده"
                          )}
                        </td>
                        <td>
                          <span
                            className={
                              !m.published
                                ? "meeting-state"
                                : m.doc.signatures.length ===
                                    m.doc.draft.members.length
                                  ? "meeting-state live"
                                  : "meeting-state pending"
                            }
                          >
                            {meetingStage(m)}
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
              row.published && !editing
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
              {!row.published || editing ? (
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
                  <div className="record-tools">
                    {!reportId &&
                      !row.doc.signatures.length &&
                      edit &&
                      allow("publish") &&
                      (row.ownerId === me || d.secretary === me) && (
                        <button
                          onClick={() => {
                            if (changed.current)
                              return warn(
                                "ابتدا تغییرات صورت‌جلسه را ذخیره کنید.",
                              );
                            warn("");
                            tell("");
                            setEditing(true);
                          }}
                        >
                          ویرایش جلسه
                        </button>
                      )}
                    {!reportId &&
                      d.secretary === me &&
                      allow("minutes") &&
                      row.doc.minutes.length > 0 &&
                      !row.doc.sentForSignatureAt &&
                      !row.doc.signatures.length && (
                        <button
                          className="primary"
                          onClick={() => confirmSignature("request-signatures")}
                        >
                          ارسال برای امضا
                        </button>
                      )}
                    {reportId && (
                      <button onClick={back}>بازگشت به جلسات</button>
                    )}
                    {allow("share") && allow("report") && (
                      <button onClick={() => share(row)}>
                        <Share2 size={15} />
                        اشتراک گزارش
                      </button>
                    )}
                    {allow("report") && (
                      <button
                        onClick={() =>
                          run(async () =>
                            report(
                              await request<Row>("/" + row.id + "/report"),
                            ),
                          )
                        }
                      >
                        <Printer size={15} />
                        چاپ گزارش / PDF
                      </button>
                    )}
                  </div>
                  <MeetingRecord
                    meeting={row}
                    onSign={() => confirmSignature("sign")}
                    readOnly={!!reportId}
                    {...{ data, me, allow, action }}
                  />
                  {!reportId &&
                    !row.doc.signatures.length &&
                    allow("minutes") &&
                    d.secretary === me && (
                      <Minutes
                        touched={() => {
                          changed.current = true;
                        }}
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
