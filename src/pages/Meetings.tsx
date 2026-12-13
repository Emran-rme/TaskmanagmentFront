import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { createPortal } from "react-dom";
import { can, type RootState } from "../store";
import { notifyError } from "../lib/toasts";
import { toast } from "react-toastify";
import DatePicker from "../components/JalaliDatePicker";
import { jalali } from "../lib/jalali";
import "./meetings.css";

type Item = {
  id: string;
  title: string;
  presenter: number | null;
  minutes: number | null;
};
type Draft = {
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
        secretary: null,
        members: [],
        agenda: [],
      },
      minutes: [],
      signatures: [],
      history: [],
    },
  };
}

export default function Meetings() {
  const { user, token } = useSelector((s: RootState) => s.auth);
  const [data, set] = useState<Data>(),
    [row, open] = useState<Row>(),
    [busy, wait] = useState(false),
    [print, report] = useState<Row>();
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
    return val;
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    try {
      await fn();
    } catch (err) {
      notifyError((err as Error).message);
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
    void run(() => load());
  }, [token, user?.company, user?.activeRoleName]);
  useEffect(() => {
    if (print) {
      window.print();
      report(undefined);
    }
  }, [print]);
  if (!data)
    return (
      <button disabled={busy} onClick={() => run(() => load())}>
        {busy ? "در حال دریافت جلسات…" : "تلاش دوباره"}
      </button>
    );
  const people = data.people;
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

      set({
        ...data!,
        items: [saved, ...data!.items.filter((m) => m.id !== saved.id)],
      });
      toast.success(
        publish ? "جلسه منتشر و دعوت‌ها ثبت شد." : "تغییرات ثبت شد.",
      );
    });
  }
  const d = row?.doc.draft;
  const edit = allow("draft"),
    agenda = allow("agenda");
  function save(form: HTMLFormElement, publish: boolean) {
    const values = new FormData(form);
    function date(k: string) {
      const day = values.get(k);
      return day && values.get(k + "Time")
        ? day + "T" + values.get(k + "Time") + ":00"
        : null;
    }
    if (
      edit &&
      publish &&
      ["start", "end"].some((k) => !values.get(k) || !values.get(k + "Time"))
    )
      return notifyError("تاریخ و ساعت شروع و پایان را مشخص کنید.");
    if (!edit) return action(agenda ? "agenda" : "", d!.agenda, publish);
    const draft = {
      ...d,
      title: values.get("title"),
      description: values.get("description"),
      startDay: values.get("start") || null,
      endDay: values.get("end") || null,
      startClock: values.get("startTime")
        ? values.get("startTime") + ":00"
        : null,
      endClock: values.get("endTime") ? values.get("endTime") + ":00" : null,
      start: date("start"),
      end: date("end"),
      secretary: Number(values.get("secretary")) || null,
      members: values.getAll("members").map(Number),
    };
    action("draft", draft, publish);
  }
  const show = (m: Row) => {
    const { draft, signatures, minutes, history } = m.doc;
    const complete = signatures.length === draft.members.length;
    return (
      <>
        <h2>{draft.title}</h2>
        <p>{draft.description}</p>
        <p>
          {m.company} · {modes[draft.mode]} · {time(draft.start)} تا{" "}
          {time(draft.end)}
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
        {draft.members.map((id) => {
          const s = signatures.find((x) => x.userId === id);
          return (
            <p key={id}>
              {name(id)} ·{" "}
              {s ? "امضا در " + stamp(s.signedAt) : "در انتظار امضا"}
            </p>
          );
        })}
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
                    {!print &&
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
        {!row ? (
          <>
            <header>
              <h2>جلسات و صورت‌جلسات</h2>
              <select
                aria-label="شرکت"
                value={data.company || ""}
                onChange={(e) => run(() => load(e.target.value))}
              >
                {data.companies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              {edit && data.company && (
                <button
                  className="primary"
                  onClick={() => open(blank(data.company, me))}
                >
                  ایجاد جلسه
                </button>
              )}
              <button onClick={() => run(() => load(data.company))}>
                به‌روزرسانی
              </button>
            </header>
            {!data.items.length && (
              <p>جلسه‌ای در این شرکت برای شما ثبت نشده است.</p>
            )}
            {data.items.map((m) => (
              <button
                className="meeting-line"
                key={m.id}
                onClick={() => open(structuredClone(m))}
              >
                <b>{m.doc.draft.title || "بدون عنوان"}</b>
                <span>{time(m.doc.draft.start)}</span>
                <em>{m.published ? "منتشر شده" : "پیش‌نویس"}</em>
              </button>
            ))}
          </>
        ) : (
          d && (
            <div key={row.id + ":" + row.revision}>
              {!row.published ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(
                      e.currentTarget,
                      (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                        "value",
                      ) === "publish",
                    );
                  }}
                >
                  <header>
                    <h2>{row.revision ? "ویرایش جلسه" : "ایجاد جلسه"}</h2>
                    <em>پیش‌نویس</em>
                  </header>
                  <fieldset disabled={!edit}>
                    <label>
                      عنوان جلسه
                      <input name="title" defaultValue={d.title} />
                    </label>
                    <label>
                      شرح جلسه
                      <textarea
                        rows={3}
                        name="description"
                        defaultValue={d.description}
                      />
                    </label>
                    <div className="meeting-grid">
                      {(["start", "end"] as const).map((k) => (
                        <div key={k}>
                          {k === "start" ? "زمان شروع" : "زمان پایان"}
                          <div className="meeting-time">
                            <DatePicker
                              name={k}
                              defaultValue={
                                d[k]?.slice(0, 10) ??
                                (k === "start" ? d.startDay : d.endDay) ??
                                ""
                              }
                            />
                            <input
                              aria-label={
                                "ساعت " + (k === "start" ? "شروع" : "پایان")
                              }
                              type="time"
                              name={k + "Time"}
                              defaultValue={
                                d[k]?.slice(11, 16) ??
                                (k === "start"
                                  ? d.startClock
                                  : d.endClock
                                )?.slice(0, 5) ??
                                ""
                              }
                            />
                          </div>
                        </div>
                      ))}
                      <div>
                        شیوه برگزاری
                        <div className="meeting-time">
                          {Object.entries(modes).map(([v, t]) => (
                            <label key={v}>
                              <input
                                type="radio"
                                name="mode"
                                checked={d.mode === v}
                                onChange={() => {
                                  d.mode = v;
                                  open({ ...row });
                                }}
                              />{" "}
                              {t}
                            </label>
                          ))}
                        </div>
                      </div>
                      <label>
                        دبیر جلسه
                        <select
                          name="secretary"
                          defaultValue={d.secretary || ""}
                        >
                          {options()}
                        </select>
                      </label>
                    </div>
                    {d.mode !== "online" && (
                      <label>
                        محل جلسه
                        <input
                          value={d.place}
                          list="rooms"
                          onChange={(e) => {
                            d.place = e.target.value;
                            open({ ...row });
                          }}
                        />
                        <datalist id="rooms">
                          {Array.from(
                            new Set(
                              data.items
                                .map((m) => m.doc.draft.place)
                                .filter(Boolean),
                            ),
                          ).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </datalist>
                      </label>
                    )}
                    {d.mode !== "onsite" && (
                      <label>
                        پیوند جلسه
                        <input
                          dir="ltr"
                          value={d.link}
                          onChange={(e) => {
                            d.link = e.target.value;
                            open({ ...row });
                          }}
                        />
                      </label>
                    )}
                    <h3>دعوت اعضا</h3>
                    <div className="meeting-members">
                      {Object.entries(people).map(([id, n]) => (
                        <label key={id}>
                          <input
                            type="checkbox"
                            name="members"
                            value={id}
                            defaultChecked={d.members.includes(+id)}
                          />{" "}
                          {n}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <h3>بندهای دستور جلسه</h3>
                  <fieldset disabled={!agenda}>
                    {d.agenda.map((item, i) => {
                      function change(p: Partial<Item>) {
                        Object.assign(item, p);
                        open({ ...row! });
                      }
                      function move(offset: number) {
                        d!.agenda.splice(i, 1);
                        if (offset) d!.agenda.splice(i + offset, 0, item);
                        open({ ...row! });
                      }
                      return (
                        <article key={item.id}>
                          <label>
                            {i + 1}. عنوان بند
                            <input
                              value={item.title}
                              onChange={(e) =>
                                change({ title: e.target.value })
                              }
                            />
                          </label>
                          <div className="meeting-grid">
                            <label>
                              مسئول ارائه
                              <select
                                value={item.presenter || ""}
                                onChange={(e) =>
                                  change({ presenter: +e.target.value || null })
                                }
                              >
                                {options()}
                              </select>
                            </label>
                            <label>
                              زمان تقریبی (دقیقه)
                              <input
                                type="number"
                                min={1}
                                max={1440}
                                value={item.minutes ?? ""}
                                onChange={(e) =>
                                  change({ minutes: +e.target.value || null })
                                }
                              />
                            </label>
                          </div>
                          {agenda && (
                            <>
                              <button
                                type="button"
                                disabled={!i}
                                onClick={() => move(-1)}
                              >
                                بالا
                              </button>
                              <button
                                type="button"
                                disabled={i === d.agenda.length - 1}
                                onClick={() => move(1)}
                              >
                                پایین
                              </button>
                              <button type="button" onClick={() => move(0)}>
                                حذف بند
                              </button>
                            </>
                          )}
                        </article>
                      );
                    })}
                    {agenda && (
                      <button
                        type="button"
                        onClick={() => {
                          d.agenda.push({
                            id: crypto.randomUUID(),
                            title: "",
                            presenter: null,
                            minutes: null,
                          });
                          open({ ...row });
                        }}
                      >
                        ＋ افزودن بند
                      </button>
                    )}
                  </fieldset>
                  <aside>
                    با ذخیره پیش‌نویس، دعوت‌نامه‌ای ارسال نمی‌شود. هنگام انتشار،
                    دبیر و ارائه‌دهندگان نیز دعوت می‌شوند.
                  </aside>
                  {(edit || agenda) && (
                    <button value="save">ذخیره پیش‌نویس</button>
                  )}
                  {allow("publish") && (
                    <button className="primary" value="publish">
                      انتشار جلسه
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => run(() => load(data.company))}
                  >
                    انصراف
                  </button>
                </form>
              ) : (
                <>
                  <button onClick={() => run(() => load(data.company))}>
                    بازگشت به جلسات
                  </button>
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
                  {allow("sign") &&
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
                  {!row.doc.signatures.length &&
                    allow("minutes") &&
                    (row.ownerId === me || d.secretary === me) && (
                      <Minutes
                        row={row}
                        options={options}
                        save={(m) => action("minutes", m)}
                      />
                    )}
                </>
              )}
            </div>
          )
        )}
      </fieldset>
    </div>
  );
}

function Minutes({
  row,
  options,
  save,
}: {
  row: Row;
  options: (ids: number[]) => React.ReactNode;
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
          return notifyError("مهلت هر مصوبه را مشخص کنید.");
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
      <button className="primary">ذخیره صورت‌جلسه</button>
    </form>
  );
}
