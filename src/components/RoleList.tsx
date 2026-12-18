import { useState } from "react";
import { Pencil, Search, Trash2 } from "lucide-react";
import { companyScope } from "../lib/companyScope";
import { normalize } from "../lib/personnel";

type Role = {
  id: string;
  name: string;
  description?: string;
  companiesJson: string;
  permissionsJson: string;
};
function Scope({ companies }: { companies: string[] }) {
  const [expanded, toggle] = useState(false);
  const all = companies.includes("*");
  const names = companies.filter((c) => c !== "*");
  if (!companies.length) return <>—</>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {all && (
        <span className="rounded-md bg-teal-50 px-2 py-1 text-xs text-teal-800 dark:bg-teal-950 dark:text-teal-200">
          کل گروه
        </span>
      )}
      {(!all || expanded) &&
        (expanded ? names : names.slice(0, 1)).map((name) => (
          <span
            key={name}
            className="rounded-md bg-slate-100 px-2 py-1 text-xs leading-5 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {name}
          </span>
        ))}
      {names.length > (all ? 0 : 1) && (
        <button
          type="button"
          className="rounded px-1 py-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-300"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          {expanded
            ? "بستن فهرست"
            : (names.length - (all ? 0 : 1)).toLocaleString("fa-IR") +
              " شرکت دیگر"}
        </button>
      )}
    </div>
  );
}
export default function RoleList({
  roles,
  duties = [],
  edit,
  remove,
  busy,
}: {
  roles: Role[];
  duties?: string[];
  edit: (role: Role) => void;
  remove: (role: Role) => void;
  busy: boolean;
}) {
  const [query, search] = useState("");
  const term = normalize(query);
  const rows = roles
    .map((role) => ({
      role,
      companies: companyScope(JSON.parse(role.companiesJson || "[]")),
    }))
    .filter(({ role, companies }) =>
      normalize(
        [
          role.name,
          role.description,
          ...companies.map((n) => (n === "*" ? "کل گروه" : n)),
        ].join(" "),
      ).includes(term),
    );
  const grid =
    " items-center gap-3 px-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.6fr)_7rem]";
  return (
    <section
      aria-label="فهرست نقش‌ها"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <h2 className="font-bold">
          نقش‌ها{" "}
          <span className="ms-1 text-xs text-slate-500 dark:text-slate-400">
            {rows.length.toLocaleString("fa-IR")}
          </span>
        </h2>
        <label className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 focus-within:ring-2 focus-within:ring-sky-500 sm:w-80 dark:border-slate-700">
          <Search size={16} className="text-slate-400" />
          <input
            type="search"
            aria-label="جستجوی نقش یا شرکت"
            placeholder="جستجوی نقش یا شرکت"
            className="w-full bg-transparent text-xs outline-none"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div
        className={
          grid +
          " hidden bg-slate-50 py-3 text-xs font-semibold text-slate-500 md:grid dark:bg-slate-800 dark:text-slate-300"
        }
      >
        <span>نام نقش</span>
        <span>توضیحات</span>
        <span>محدودهٔ دسترسی</span>
        <span className="text-center">عملیات</span>
      </div>
      {rows.map(({ role, companies }) => (
        <article
          key={role.id}
          className={
            grid +
            " grid border-t border-slate-100 py-3 leading-6 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
          }
        >
          <div className="break-words">
            <h3 className="font-semibold">{role.name}</h3>
            <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {JSON.parse(role.permissionsJson || "[]").length.toLocaleString(
                  "fa-IR",
                )}{" "}
                مجوز
              </span>
              {duties.includes(role.id) && (
                <span className="text-sky-700 dark:text-sky-300">
                  ویژه اعضای پروژه
                </span>
              )}
            </div>
          </div>
          <div className="break-words text-xs leading-6 text-slate-600 dark:text-slate-300">
            {role.description || <span className="hidden md:inline">—</span>}
          </div>
          <Scope companies={companies} />
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              aria-label={"ویرایش " + role.name}
              onClick={() => edit(role)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs text-sky-700 hover:bg-sky-100 dark:text-sky-300 dark:hover:bg-sky-900"
            >
              <Pencil size={14} />
              ویرایش
            </button>
            <button
              type="button"
              disabled={busy}
              title="حذف نقش"
              aria-label={"حذف " + role.name}
              onClick={() => {
                if (confirm("نقش «" + role.name + "» حذف شود؟")) remove(role);
              }}
              className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </article>
      ))}
      {!rows.length && (
        <p className="p-6 text-center text-slate-500">نقشی پیدا نشد.</p>
      )}
    </section>
  );
}
