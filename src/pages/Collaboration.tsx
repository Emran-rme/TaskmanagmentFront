import { useAccess } from "../lib/useAccess";
import { useEffect, useState } from "react";

import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { can } from "../store";
import { secondary, input, Card } from "../components/ui";
import { notifyError } from "../lib/toasts";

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
            const url =
              location.origin +
              (await api<{ path: string }>(path, "POST")).path;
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
    api<{ path: string }>("links/" + id)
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
import { matches, type Person } from "../lib/personnel";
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
      api<Person[]>("personnel")
        .then((x) => active && set(x))
        .catch(fail);
    if (stats)
      api<Record<string, number>>("personnel/metrics")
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
