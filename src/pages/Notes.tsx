import { useEffect, useRef, useState } from "react";
import {
  Plus,
  RefreshCw,
  Search,
  NotebookPen,
  Pencil,
  Trash2,
  Share2,
  LockKeyhole,
  Users,
} from "lucide-react";

import Modal from "../components/Modal";
import { normalize } from "../lib/personnel";
import { can } from "../store";
import { useAccess } from "../lib/useAccess";
import "./notes.css";

type Note = {
  id: string;
  title: string;
  body: string;
  author: string;
  mine: boolean;
  updated: string;
  revision: number;
  readers: number[];
};
type Recipient = { id: number; name: string; username: string };
type Dialog =
  | { kind: "edit"; note?: Note }
  | { kind: "share"; note: Note; people: Recipient[] }
  | { kind: "view"; note: Note };
const filters = ["همه", "یادداشت‌های من", "دریافتی"] as const;
const date = (n: Note) =>
  new Date(n.updated).toLocaleDateString("fa-IR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function Recipients({
  note,
  people,
  save,
}: {
  note: Note;
  people: Recipient[];
  save: (ids: number[]) => void;
}) {
  const [query, search] = useState("");
  const [selected, choose] = useState(
    () =>
      new Set(
        people.filter((p) => note.readers.includes(p.id)).map((p) => p.id),
      ),
  );
  const matches = people.filter((p) =>
    normalize(p.name + " " + p.username).includes(normalize(query)),
  );
  return (
    <div className="note-share">
      <input
        type="search"
        aria-label="جستجوی گیرنده"
        placeholder="نام یا نام کاربری"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="note-actions">
        <button
          onClick={() =>
            choose(new Set([...selected, ...matches.map((p) => p.id)]))
          }
        >
          {query ? "انتخاب نتایج" : "انتخاب همه کاربران"}
        </button>
        <button onClick={() => choose(new Set())}>پاک کردن انتخاب</button>
      </div>
      <div className="note-people">
        {matches.map((p) => (
          <label key={p.id}>
            <input
              type="checkbox"
              checked={selected.has(p.id)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(p.id);
                else next.delete(p.id);
                choose(next);
              }}
            />
            {p.name}
            <bdi>{p.username}</bdi>
          </label>
        ))}
        {!matches.length && "کاربری پیدا نشد."}
      </div>
      <button
        className="note-primary"
        onClick={() => {
          if (
            !selected.size ||
            confirm(
              "این یادداشت با " +
                selected.size.toLocaleString("fa-IR") +
                " نفر به اشتراک گذاشته شود؟",
            )
          )
            save([...selected]);
        }}
      >
        ذخیره گیرندگان ({selected.size.toLocaleString("fa-IR")})
      </button>
    </div>
  );
}

export default function Notes() {
  const { user } = useAccess();
  return (
    <Notebook
      key={JSON.stringify([user?.id, user?.company, user?.activeRoleName])}
    />
  );
}
function Notebook() {
  const { user, api } = useAccess();
  const dirty = useRef(false);
  const [saved, markSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => markSaved(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [saved]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [dialog, open] = useState<Dialog>();
  const [filter, select] = useState<(typeof filters)[number]>("همه");
  const [query, search] = useState("");
  const [busy, wait] = useState(true);
  const [error, warn] = useState("");
  const [version, reload] = useState(0);
  const allow = (key: string) => can(user, "notes." + key);
  useEffect(() => {
    let current = true;
    wait(true);
    warn("");
    api<Note[]>("notes")
      .then((data: Note[]) => {
        if (current) setNotes(data);
      })
      .catch((err: Error) => {
        if (current) warn(err.message);
      })
      .finally(() => {
        if (current) wait(false);
      });
    return () => {
      current = false;
    };
  }, [version, api]);
  function close() {
    if (dirty.current && !confirm("تغییرات ذخیره نشده است. پنجره بسته شود؟"))
      return;
    dirty.current = false;
    warn("");
    open(undefined);
  }
  async function run(work: () => Promise<void>) {
    wait(true);
    markSaved(false);
    warn("");
    try {
      await work();
    } catch (err) {
      warn((err as Error).message);
    } finally {
      wait(false);
    }
  }
  function save(path: string, method: string, body?: unknown) {
    void run(async () => {
      await api("notes" + path, method, body);
      dirty.current = false;
      close();
      reload((n) => n + 1);
      markSaved(true);
    });
  }
  const visible = notes.filter(
    (n) =>
      (filter === "همه" || n.mine === (filter === "یادداشت‌های من")) &&
      normalize([n.title, n.body, n.author].join(" ")).includes(
        normalize(query),
      ),
  );
  return (
    <fieldset className="notebook" disabled={busy}>
      <div className="notes-bar">
        <div role="group" aria-label="فیلتر یادداشت‌ها">
          {filters.map((t) => (
            <button
              key={t}
              aria-pressed={filter === t}
              onClick={() => select(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input
            aria-label="جستجوی یادداشت"
            type="search"
            placeholder="جستجو در یادداشت‌ها"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button
          aria-label="به‌روزرسانی"
          title="به‌روزرسانی"
          onClick={() => reload((v) => v + 1)}
        >
          <RefreshCw size={16} />
        </button>
        {allow("write") && (
          <button
            className="note-primary"
            onClick={() => open({ kind: "edit" })}
          >
            <Plus size={16} />
            یادداشت جدید
          </button>
        )}
      </div>
      {saved && !error && (
        <small role="status" className="note-saved">
          تغییرات ذخیره شد.
        </small>
      )}
      {!dialog && error && <p role="alert">{error}</p>}
      {!visible.length && !error && (
        <div className="notes-empty">
          <NotebookPen size={26} />
          {busy
            ? "در حال دریافت یادداشت‌ها…"
            : query
              ? "نتیجه‌ای پیدا نشد."
              : "در این بخش یادداشتی ندارید."}
        </div>
      )}
      <div className="notes-grid">
        {visible.map((n) => (
          <article key={n.id}>
            <button
              className="note-preview"
              onClick={() => open({ kind: "view", note: n })}
            >
              <span>
                {n.mine && !n.readers.length ? (
                  <LockKeyhole size={14} />
                ) : (
                  <Users size={15} />
                )}
                {n.mine ? (n.readers.length ? "اشتراکی" : "شخصی") : n.author}
                <time>{date(n)}</time>
              </span>
              <strong>{n.title}</strong>
              <p>{n.body}</p>
            </button>
            {n.mine &&
              (allow("write") || allow("share") || allow("delete")) && (
                <div className="note-actions">
                  {allow("write") && (
                    <button onClick={() => open({ kind: "edit", note: n })}>
                      <Pencil size={15} />
                      ویرایش
                    </button>
                  )}
                  {allow("share") && (
                    <button
                      onClick={() =>
                        run(async () =>
                          open({
                            kind: "share",
                            note: n,
                            people: await api<Recipient[]>("notes/recipients"),
                          }),
                        )
                      }
                    >
                      <Share2 size={15} />
                      اشتراک‌گذاری{" "}
                      {n.readers.length > 0 &&
                        "(" + n.readers.length.toLocaleString("fa-IR") + ")"}
                    </button>
                  )}
                  {allow("delete") && (
                    <button
                      className="note-delete"
                      aria-label={"حذف " + n.title}
                      title="حذف"
                      onClick={() => {
                        if (
                          confirm("یادداشت برای شما و تمام گیرندگان حذف شود؟")
                        )
                          save(
                            "/" + n.id + "?revision=" + n.revision,
                            "DELETE",
                          );
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )}
          </article>
        ))}
      </div>
      {dialog && (
        <Modal
          className="note-dialog"
          busy={busy}
          onClose={close}
          title={
            dialog.kind === "share"
              ? "اشتراک‌گذاری یادداشت"
              : dialog.kind === "view"
                ? "مشاهده یادداشت"
                : dialog.note
                  ? "ویرایش یادداشت"
                  : "یادداشت جدید"
          }
        >
          <fieldset disabled={busy}>
            {error && <p role="alert">{error}</p>}
            {dialog.kind === "view" && (
              <div className="note-content">
                <h2>{dialog.note.title}</h2>
                <small>
                  {dialog.note.author} · {date(dialog.note)}
                </small>
                <p>{dialog.note.body}</p>
              </div>
            )}
            {dialog.kind === "share" && allow("share") && (
              <Recipients
                {...dialog}
                save={(users) =>
                  save("/" + dialog.note.id + "/recipients", "PUT", {
                    revision: dialog.note.revision,
                    users,
                  })
                }
              />
            )}
            {dialog.kind === "edit" && allow("write") && (
              <form
                onChange={() => {
                  dirty.current = true;
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = new FormData(e.currentTarget),
                    n = dialog.note;
                  save(n ? "/" + n.id : "", n ? "PUT" : "POST", {
                    title: values.get("title"),
                    body: values.get("body"),
                    revision: n?.revision || 0,
                  });
                }}
              >
                <label>
                  عنوان یادداشت
                  <input
                    name="title"
                    defaultValue={dialog.note?.title}
                    maxLength={300}
                    required
                  />
                </label>
                <label>
                  متن یادداشت
                  <textarea
                    name="body"
                    defaultValue={dialog.note?.body}
                    rows={7}
                    required
                  />
                </label>
                <div className="note-actions">
                  <button className="note-primary">ذخیره</button>
                  <button type="button" onClick={close}>
                    انصراف
                  </button>
                </div>
              </form>
            )}
          </fieldset>
        </Modal>
      )}
    </fieldset>
  );
}
