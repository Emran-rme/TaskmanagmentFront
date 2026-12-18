import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { normalize } from "../lib/personnel";
import PermissionHelp from "./PermissionHelp";
import { permissionHelp } from "../lib/permissionHelp";

type Option = { value: string; label: string; operations?: string[] };
const categories: Record<string, string> = {
  referrals: "ارجاع وظایف",
  projects: "پروژه‌ها",
  tasks: "وظایف",
  dashboard: "داشبورد",
  management: "مدیریت سامانه",
  system: "مدیریت سامانه",
};
export default function GrantSwitches({
  items,
  defaultValues,
  disabled,
  name,
}: {
  items: Option[];
  defaultValues: string[];
  disabled: boolean;
  name: string;
}) {
  const [chosen, set] = useState(() => new Set(defaultValues));
  const [query, search] = useState("");
  const [only, filter] = useState(false);
  const groups = new Map<string, Option[]>();
  const clean = normalize(query);
  for (const item of items) {
    const parts = item.label.split(/\s+\/\s+/);
    const group = item.operations
      ? "مجوزهای ترکیبی"
      : parts.length > 1
        ? parts.shift()!
        : (categories[item.value.split(".")[0]] ?? "سایر مجوزها");
    if (
      (only && !chosen.has(item.value)) ||
      !normalize(group + " " + item.label + " " + item.value).includes(clean)
    )
      continue;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ ...item, label: parts.join(" / ") });
  }
  function flip(key: string, on: boolean) {
    const next = new Set(chosen);
    if (on) next.add(key);
    else next.delete(key);
    if (
      on &&
      key.startsWith("meetings.") &&
      items.some((i) => i.value === "meetings.read")
    )
      next.add("meetings.read");
    if (on && key === "meetings.share") next.add("meetings.report");
    if (on && ["meetings.external", "meetings.venues"].includes(key))
      next.add("meetings.draft");
    set(next);
  }
  return (
    <div className="grant-box">
      {[...chosen].map((k) => (
        <input key={k} type="hidden" name={name} value={k} />
      ))}
      <div className="grant-tools">
        <label>
          <Search size={16} />
          <input
            aria-label="جستجوی مجوز"
            placeholder="جستجوی نام یا کد مجوز"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </label>
        <button type="button" aria-pressed={only} onClick={() => filter(!only)}>
          فقط فعال‌ها · {chosen.size.toLocaleString("fa-IR")}
        </button>
      </div>
      {chosen.has("system.admin") && (
        <p role="status">
          اختیار کامل سامانه فعال است. این نقش به همهٔ بخش‌ها دسترسی دارد.
        </p>
      )}
      {[...chosen].some((k) => k.startsWith("meetings.")) &&
        !chosen.has("meetings.read") && (
          <p role="alert">
            برای نمایش منوی جلسات، «مشاهده جلسات من» را فعال کنید.
          </p>
        )}
      {!groups.size && <p>مجوزی پیدا نشد.</p>}
      {[...groups]
        .sort(([a], [b]) => a.localeCompare(b, "fa"))
        .map(([group, opts]) => (
          <details
            key={group + (clean ? "search" : "all")}
            open={!!clean || undefined}
          >
            <summary>
              <ChevronDown size={16} />
              {group}
              <small>
                {opts
                  .filter((o) => chosen.has(o.value))
                  .length.toLocaleString("fa-IR")}{" "}
                از {opts.length.toLocaleString("fa-IR")}
              </small>
            </summary>
            <div>
              {opts.map((o) => (
                <div key={o.value} className="flex items-center gap-1">
                  <PermissionHelp
                    label={o.label}
                    text={permissionHelp(o.value, o.label, o.operations)}
                  />
                  <label className="min-w-0 flex-1">
                    <span>{o.label}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={chosen.has(o.value)}
                      disabled={disabled}
                      onChange={(e) => flip(o.value, e.target.checked)}
                    />
                  </label>
                </div>
              ))}
            </div>
          </details>
        ))}
    </div>
  );
}
