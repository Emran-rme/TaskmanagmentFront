import { attendeeIds, presenterIds } from "../../lib/meetingDraft";
import { CalendarDays, Users, FileText } from "lucide-react";
import { useState } from "react";
import DatePicker from "../../components/JalaliDatePicker";
import OrganizationTreeSelect from "../../components/OrganizationTreeSelect";
import { normalize } from "../../lib/personnel";
import { fa } from "../../lib/jalali";
import {
  modes,
  type Data,
  type Row,
  type Venue,
  type Item,
  type Draft,
} from "./model";
export function CompanyTree({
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
export function Editor({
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
  request: <T = unknown>(url: string, body?: unknown) => Promise<T>;
  run: (fn: () => Promise<void>) => Promise<void>;
  action: (key: "draft" | "agenda" | "publish", body?: unknown) => void;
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
  const [guest, changeGuest] = useState({ name: "", mobile: "", email: "" });
  const empty = () =>
    ({
      id: crypto.randomUUID(),
      title: "",
      presenter: null,
      minutes: null,
    }) as Item;
  const [item, change] = useState<Item>(empty);
  const selected = presenterIds(item);
  function setPresenters(ids: number[]) {
    change({ ...item, presenter: ids[0] ?? null, presenters: ids });
  }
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
  const attendees = attendeeIds(d);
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
      if (kind === "members" || (start && end)) await available(id);
      patch(
        kind === "members"
          ? { members: [...d.members, id] }
          : kind === "secretary"
            ? { secretary: id, observer: id }
            : { observer: id },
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
        <em>{row.published ? "ویرایش پیش از امضا" : "پیش‌نویس"}</em>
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
              value={d.observer ?? d.secretary}
              pick={(id) => choose(id, "observer")}
            />
            {d.observer && d.observer !== d.secretary && (
              <button onClick={() => patch({ observer: d.secretary })}>
                بازنشانی ناظر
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
                      const v = await request<Venue>("/venues", {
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
                        id === d.observer ? (
                          "دبیر و ناظر"
                        ) : (
                          "دبیر"
                        )
                      ) : id === d.observer ? (
                        "ناظر"
                      ) : d.agenda.some((a) => presenterIds(a).includes(id)) ? (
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
                  <td>
                    {g.name}
                    <small className="block break-all" dir="ltr">
                      {g.email}
                    </small>
                  </td>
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
        {!row.published && allow("external") && (
          <details>
            <summary>＋ مهمان بیرون سازمان</summary>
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
              <input
                type="email"
                dir="ltr"
                placeholder="name@example.com"
                aria-label="ایمیل مهمان"
                value={guest.email}
                onChange={(e) =>
                  changeGuest({ ...guest, email: e.target.value.trim() })
                }
              />
              <button
                type="button"
                onClick={() => {
                  if (
                    !guest.name.trim() ||
                    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email) ||
                    guests.some(
                      (g) =>
                        g.email?.toLowerCase() === guest.email.toLowerCase(),
                    ) ||
                    !/^09[0-9]{9}$/.test(guest.mobile) ||
                    guests.some((g) => g.mobile === guest.mobile)
                  )
                    return warn(
                      "نام، ایمیل و شماره همراه معتبر و غیرتکراری وارد کنید.",
                    );
                  patch({ guests: [...guests, guest] });
                  changeGuest({ name: "", mobile: "", email: "" });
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
                <th>مسئولان ارائه</th>
                <th>دقیقه</th>
                <th>ترتیب و ویرایش</th>
              </tr>
            </thead>
            <tbody>
              {d.agenda.map((a, i) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td>{presenterIds(a).map((id) => data.people[id]).join("، ")}</td>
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
              <div className="min-w-0">
                <Finder
                  label="مسئولان ارائه"
                  data={data}
                  exclude={selected}
                  pick={(id) => setPresenters([...selected, id])}
                />
                {selected.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {selected.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-xs text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                          aria-label={`حذف ${data.people[id]} از مسئولان ارائه`}
                          onClick={() => setPresenters(selected.filter((user) => user !== id))}
                        >
                          {data.people[id]} <span aria-hidden="true">×</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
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
                    selected.length === 0 ||
                    !item.minutes ||
                    item.minutes < 1 ||
                    !Number.isInteger(item.minutes)
                  )
                    throw Error("عنوان، حداقل یک مسئول و زمان بند را مشخص کنید.");
                  const old = d.agenda.find((a) => a.id === item.id);
                  if (
                    !from ||
                    !to ||
                    total - (old?.minutes || 0) + item.minutes > duration
                  )
                    throw Error(
                      "زمان بند از ظرفیت جلسه بیشتر است یا ساعت تعیین نشده است.",
                    );
                  for (const id of selected) {
                    try {
                      await available(id);
                    } catch (error) {
                      if (error instanceof Error)
                        throw Error(data.people[id] + " — " + error.message);
                      throw error;
                    }
                  }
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
            {row.published ? "ذخیره تغییرات" : "ذخیره پیش‌نویس"}
          </button>
        )}
        {!row.published && allow("publish") && (
          <button
            className="primary"
            disabled={!row.revision || dirty}
            onClick={() =>
              confirm("جلسه تأیید و دعوت‌ها ارسال شوند؟") && action("publish")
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
