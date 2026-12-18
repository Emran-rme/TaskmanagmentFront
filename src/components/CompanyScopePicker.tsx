import { useState } from "react";
import { changeCompany, companyScope } from "../lib/companyScope";

export default function CompanyScopePicker({
  companies,
  initial,
  disabled,
}: {
  companies: string[];
  initial: string[];
  disabled: boolean;
}) {
  const [selected, setSelected] = useState(() => companyScope(initial));
  const all = selected.includes("*");
  const count = all
    ? companies.length
    : companies.filter((name) => selected.includes(name)).length;

  function checkbox(value: string) {
    return (
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-sky-600"
        checked={all || selected.includes(value)}
        disabled={disabled}
        onChange={(event) => {
          const checked = event.currentTarget.checked;
          setSelected((previous) =>
            changeCompany(previous, companies, value, checked),
          );
        }}
      />
    );
  }
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      {selected.map((value) => (
        <input key={value} type="hidden" name="companies" value={value} />
      ))}
      <label className="flex cursor-pointer items-center gap-2 border-b border-slate-200 pb-3 text-sm font-semibold dark:border-slate-700">
        {checkbox("*")}
        کل گروه
        <span className="ms-auto text-xs font-normal text-slate-500 dark:text-slate-300">
          {count.toLocaleString("fa-IR")} از{" "}
          {companies.length.toLocaleString("fa-IR")} شرکت
        </span>
      </label>
      <div className="mt-2 grid gap-1 sm:grid-cols-2">
        {companies.map((company) => (
          <label
            key={company}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-2 text-xs hover:bg-sky-50 dark:hover:bg-slate-800"
          >
            {checkbox(company)}
            {company}
          </label>
        ))}
      </div>
    </div>
  );
}
