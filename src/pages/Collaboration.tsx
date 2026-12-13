import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { can, type RootState } from "../store";
import { button, secondary, input, Card } from "../components/ui";
import { notifyError } from "../lib/toasts";

function useAccess() {
  const { user, token } = useSelector((s: RootState) => s.auth);
  async function api(path: string, method = "GET", body?: unknown) {
    const r = await fetch("/api/" + path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify(body),
    });
    const val = await r.json().catch(() => null);
    if (!r.ok)
      throw new Error(
        val?.message || "مورد یافت نشد یا در نقش و شرکت فعلی دسترسی ندارید.",
      );
    return val;
  }
  return { api, user, token };
}
const fail = (e: Error) => notifyError(e.message);
export function ShareLink({
  kind,
  id,
}: {
  kind: "tasks" | "projects";
  id: string;
}) {
  const { user, api } = useAccess();
  const [link, set] = useState("");
  if (!can(user, kind + ".share") || !can(user, kind + ".read")) return null;
  const path = "links/" + kind + "/" + id;
  return (
    <div className="flex flex-wrap gap-2">
      <button
        className={secondary}
        onClick={async () => {
          try {
            const url = location.origin + (await api(path, "POST")).path;
            set(url);
            try {
              await navigator.clipboard.writeText(url);
              toast.success("لینک برای کاربران دارای دسترسی کپی شد.");
            } catch {
              toast.info("لینک را از کادر کپی کنید.");
            }
          } catch (e) {
            fail(e as Error);
          }
        }}
      >
        لینک اشتراک
      </button>
      {link && (
        <>
          <input
            aria-label="لینک اشتراک"
            className={input}
            dir="ltr"
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <small>
            فقط کاربران دارای دسترسی در شرکت مربوط می‌توانند این مورد را ببینند.
          </small>
        </>
      )}
      <button
        type="button"
        className="text-xs"
        onClick={() => {
          if (confirm("لینک‌های ساخته‌شده توسط شما برای این مورد لغو شوند؟"))
            api(path, "DELETE")
              .then(() => {
                set("");
                toast.success("لینک لغو شد.");
              })
              .catch(fail);
        }}
      >
        لغو لینک
      </button>
    </div>
  );
}
export function Shared() {
  const { id } = useParams(),
    navigate = useNavigate(),
    { api, token, user } = useAccess();
  const [message, set] = useState("در حال بررسی دسترسی…");
  useEffect(() => {
    let active = true;
    api("links/" + id)
      .then((x) => {
        if (active) navigate(x.path, { replace: true });
      })
      .catch((e) => {
        if (active) set(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, token, user?.company, user?.activeRoleName]);
  return <Card>{message}</Card>;
}
import { matches, normalize, type Person } from "../lib/personnel";
export function PersonnelPanel({
  query,
  onQuery,
}: {
  query?: string;
  onQuery?: (value: string) => void;
}) {
  const { api, token, user } = useAccess();
  const [people, set] = useState<Person[]>([]),
    [q, search] = useState(""),
    [counts, metrics] = useState<Record<string, number>>();
  const read = can(user, "personnel.search"),
    stats = can(user, "personnel.metrics");
  useEffect(() => {
    let active = true;
    set([]);
    metrics(undefined);
    if (!onQuery && read)
      api("personnel")
        .then((x) => active && set(x))
        .catch(fail);
    if (stats)
      api("personnel/metrics")
        .then((x) => active && metrics(x))
        .catch(fail);
    return () => {
      active = false;
    };
  }, [token, user?.company, user?.activeRoleName, read, stats, onQuery]);
  const result = people.filter((p) => matches(p, q));
  return (
    <div className="space-y-4 mb-4">
      {!onQuery && <h1 className="text-xl font-bold">پرسنل</h1>}
      {counts && stats && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {Object.entries({
            total: "کل پرسنل",
            active: "فعال",
            inactive: "غیرفعال",
            accounts: "دارای حساب فعال",
          }).map(([k, t]) => (
            <Card key={k}>
              <span>{t}</span>
              <strong className="block text-2xl text-sky-600">
                {counts[k].toLocaleString("fa-IR")}
              </strong>
            </Card>
          ))}
        </div>
      )}
      {read && (
        <input
          type="search"
          className={input}
          placeholder="جستجو بر اساس نام، کد پرسنلی، سمت یا وضعیت"
          value={query ?? q}
          onChange={(e) => (onQuery ?? search)(e.target.value)}
        />
      )}
      {!onQuery && read && (
        <Card>
          <p>{result.length.toLocaleString("fa-IR")} نتیجه</p>
          {result.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-b py-3"
            >
              <strong>{p.name}</strong>
              <span>{p.code}</span>
              <span>{p.position}</span>
              <span>{p.status}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

type Note = {
  id: string;
  title: string;
  body: string;
  mine: boolean;
  author: string;
  revision: number;
  readers: number[];
  updated: string;
};
type Recipient = { id: number; name: string; username: string };
export function Notes() {
  const { api, user, token } = useAccess();
  const [notes, set] = useState<Note[]>([]),
    [edit, select] = useState<Partial<Note>>(),
    [share, pick] = useState<Note>(),
    [people, list] = useState<Recipient[]>([]),
    [ids, choose] = useState<number[]>([]),
    [q, search] = useState(""),
    [busy, wait] = useState(false);
  const allow = (key: string) => can(user, "notes." + key);
  async function refresh() {
    set(await api("notes"));
    select(undefined);
    pick(undefined);
  }
  useEffect(() => {
    set([]);
    select(undefined);
    pick(undefined);
    refresh().catch(fail);
  }, [token, user?.company, user?.activeRoleName]);
  async function send(path: string, method: string, body?: unknown) {
    wait(true);
    try {
      await api("notes" + path, method, body);
      await refresh();
      toast.success("تغییرات ذخیره شد.");
    } catch (e) {
      fail(e as Error);
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset disabled={busy} className="space-y-4 min-w-0">
      <header className="flex gap-3 flex-wrap items-center">
        <h1 className="text-xl font-bold">یادداشت‌های من و دریافتی</h1>
        {allow("write") && (
          <button
            className={button}
            onClick={() => {
              select({});
              pick(undefined);
            }}
          >
            یادداشت جدید
          </button>
        )}
        <button className={secondary} onClick={() => refresh().catch(fail)}>
          به‌روزرسانی
        </button>
      </header>
      {edit && allow("write") && (
        <Card>
          <form
            key={edit.id || "new"}
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              send(edit.id ? "/" + edit.id : "", edit.id ? "PUT" : "POST", {
                title: f.get("title"),
                body: f.get("body"),
                revision: edit.revision || 0,
              });
            }}
          >
            <input
              name="title"
              placeholder="عنوان یادداشت"
              required
              maxLength={300}
              defaultValue={edit.title}
              className={input}
            />
            <textarea
              name="body"
              placeholder="متن یادداشت"
              required
              rows={7}
              defaultValue={edit.body}
              className={input}
            />
            <button className={button}>ذخیره</button>{" "}
            <button type="button" onClick={() => select(undefined)}>
              انصراف
            </button>
          </form>
        </Card>
      )}
      {share && allow("share") && (
        <Card>
          <h2>اشتراک «{share.title}» با کاربران سامانه</h2>
          <p>
            گیرندگان فقط می‌توانند یادداشت را بخوانند. با برداشتن انتخاب، دسترسی
            لغو می‌شود.
          </p>
          <input
            type="search"
            placeholder="جستجوی کاربر"
            value={q}
            className={input}
            onChange={(e) => search(e.target.value)}
          />
          <button
            className={secondary}
            onClick={() => choose(people.map((p) => p.id))}
          >
            انتخاب همه شرکت‌ها و کاربران
          </button>{" "}
          <button onClick={() => choose([])}>پاک کردن انتخاب</button>
          <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-auto my-3">
            {people
              .filter((p) =>
                normalize(p.name + p.username).includes(normalize(q)),
              )
              .map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(p.id)}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...ids, p.id]
                          : ids.filter((i) => i !== p.id),
                      )
                    }
                  />{" "}
                  {p.name} ({p.username})
                </label>
              ))}
          </div>
          <button
            className={button}
            onClick={() => {
              if (
                !ids.length ||
                confirm(
                  "اشتراک یادداشت با " + ids.length + " کاربر تأیید می‌شود؟",
                )
              )
                send("/" + share.id + "/recipients", "PUT", {
                  revision: share.revision,
                  users: ids,
                });
            }}
          >
            ذخیره گیرندگان ({ids.length})
          </button>{" "}
          <button onClick={() => pick(undefined)}>انصراف</button>
        </Card>
      )}
      {!notes.length && !edit && <p>هنوز یادداشتی ندارید.</p>}
      {notes.map((n) => (
        <Card key={n.id}>
          <div className="flex flex-wrap justify-between">
            <strong>{n.title}</strong>
            <small>
              {n.mine ? "یادداشت من" : n.author} ·{" "}
              {new Date(n.updated).toLocaleDateString("fa-IR")}
            </small>
          </div>
          <p className="whitespace-pre-wrap break-words py-4">{n.body}</p>
          {n.mine && (
            <div className="flex gap-3 flex-wrap">
              {allow("write") && (
                <button
                  className={secondary}
                  onClick={() => {
                    select(n);
                    pick(undefined);
                    window.scrollTo(0, 0);
                  }}
                >
                  ویرایش
                </button>
              )}
              {allow("share") && (
                <button
                  className={secondary}
                  onClick={() =>
                    api("notes/recipients")
                      .then((users: Recipient[]) => {
                        list(users);
                        choose(
                          users
                            .filter((p) => n.readers.includes(p.id))
                            .map((p) => p.id),
                        );
                        pick(n);
                        select(undefined);
                        search("");
                        window.scrollTo(0, 0);
                      })
                      .catch(fail)
                  }
                >
                  اشتراک‌گذاری ({n.readers.length})
                </button>
              )}
              {allow("delete") && (
                <button
                  onClick={() => {
                    if (confirm("یادداشت برای شما و تمام گیرندگان حذف شود؟"))
                      send("/" + n.id + "?revision=" + n.revision, "DELETE");
                  }}
                >
                  حذف
                </button>
              )}
            </div>
          )}
        </Card>
      ))}
    </fieldset>
  );
}
