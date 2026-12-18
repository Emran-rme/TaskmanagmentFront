import { Plus, Search, X, Check } from "lucide-react";
import { useState } from "react";
import DefinitionDialog from "./DefinitionDialog";
import DefinitionPicker from "./DefinitionPicker";
import { Card, Field, input, button, secondary, ErrorBox } from "./ui";
import { useMutateMutation, errorText } from "../store";
export type AssignmentData = {
  accessDefinitions: import("./PermissionDefinitions").PermissionDefinition[];
  users: { id: number; name: string; username: string; personnelId?: string }[];
  personnel: { id: string; name: string; code: string }[];
  units: { id: string; name: string; type: string; parentId?: string | null }[];
  projectDutyIds?: string[];
  roles: {
    id: string;
    name: string;
    companiesJson: string;
    permissionsJson?: string;
  }[];
  positions: Slot[];
  assignments: {
    positionId: string;
    userId: number;
    roleId: string;
    company?: string;
    unitId?: string;
  }[];
};
export default function UserRoleAssignments({
  data,
  userId,
  onClose,
  onSelectUser,
}: {
  data: AssignmentData;
  userId?: number | null;
  onClose?: () => void;
  onSelectUser?: (id: number) => void;
}) {
  const [internalSelectedId, setInternalSelectedId] = useState<number | null>(
    null,
  );
  const selectedId = userId === undefined ? internalSelectedId : userId;
  function setSelectedId(id: number | null) {
    if (userId === undefined) setInternalSelectedId(id);
    else if (id === null) onClose?.();
    else onSelectUser?.(id);
  }
  const [message, setMessage] = useState("");
  const [mutate, { isLoading }] = useMutateMutation();
  const selected = data.users.find((user) => user.id === selectedId);
  return (
    <>
      {userId === undefined && (
        <Card title="اتصال پرونده پرسنلی و نقش‌های مجاز">
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {data.users.map((user) => (
              <div
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span>
                  {user.name}
                  <small className="mr-3 text-slate-500">{user.username}</small>
                </span>
                <button
                  type="button"
                  className={secondary}
                  onClick={() => {
                    setSelectedId(user.id);
                    setMessage("");
                  }}
                >
                  ویرایش انتساب‌ها
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}
      {selected && (
        <DefinitionDialog
          title="پرونده پرسنلی و جایگاه‌های کاربر"
          busy={isLoading}
          onClose={() => setSelectedId(null)}
          navigator={
            <DefinitionPicker
              title="کاربر"
              items={data.users.map((user) => ({
                ...user,
                subtitle: user.username,
              }))}
              selectedId={selected.id}
              busy={isLoading}
              onSelect={(id) => {
                setSelectedId(Number(id));
                setMessage("");
              }}
            />
          }
        >
          {message && <ErrorBox message={message} />}
          <form
            key={selected.id}
            className="definition-form grid gap-5 sm:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              try {
                await mutate({
                  url: `master/users/${selected.id}/roles`,
                  method: "PUT",
                  body: {
                    personnelId: form.get("personnelId") || null,
                    ...assignmentPayload(form),
                  },
                }).unwrap();
                setSelectedId(null);
                setMessage("");
              } catch (error) {
                setMessage(errorText(error));
              }
            }}
          >
            <div className="sm:col-span-2">
              <strong>{selected.name}</strong>
              <p className="mt-1 text-xs text-slate-500">{selected.username}</p>
            </div>
            <div className="sm:col-span-2">
              <Field label="پرونده پرسنلی">
                <select
                  className={input}
                  name="personnelId"
                  defaultValue={selected.personnelId || ""}
                  disabled={isLoading}
                >
                  <option value="">بدون اتصال</option>
                  {data.personnel.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name} · {person.code}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <fieldset className="sm:col-span-2" disabled={isLoading}>
              <Positions data={data} userId={selected.id} />
            </fieldset>
            <div className="definition-actions flex gap-3 sm:col-span-2">
              <button className={button} disabled={isLoading}>
                ذخیره اطلاعات
              </button>
              <button
                type="button"
                className={secondary}
                disabled={isLoading}
                onClick={() => setSelectedId(null)}
              >
                انصراف
              </button>
            </div>
          </form>
        </DefinitionDialog>
      )}
    </>
  );
}

type Slot = {
  id?: string;
  roleId: string;
  company?: string | null;
  unitId?: string | null;
};

function assignmentPayload(form: FormData) {
  const values = form
    .getAll("positions")
    .map((value) => JSON.parse(String(value)) as Slot);
  return {
    roleIds: [...new Set(values.map((value) => value.roleId))],
    bindings: values.map(({ id, ...value }) => ({ ...value, positionId: id })),
  };
}

function Positions({ data, userId }: { data: AssignmentData; userId: number }) {
  const roles = data.roles.filter((r) => !data.projectDutyIds?.includes(r.id));
  const [selected, setSelected] = useState<Slot[]>(() =>
    data.assignments
      .filter((a) => a.userId === userId)
      .map((a) => ({
        id: a.positionId,
        roleId: a.roleId,
        company: a.company,
        unitId: a.unitId,
      })),
  );
  const [mode, setMode] = useState<"existing" | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [roleId, setRoleId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [group, setGroup] = useState(false);
  const role = roles.find((r) => r.id === roleId);
  const scope: string[] = JSON.parse(role?.companiesJson || "[]");
  const byId = new Map(data.units.map((u) => [u.id, u]));
  function chart(id?: string | null) {
    const labels: string[] = [];
    const seen = new Set<string>();
    let node = id ? byId.get(id) : undefined;
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      labels.unshift(node.name);
      if (["شرکت مادر", "شرکت تابعه"].includes(node.type))
        return { owner: node, label: labels.join(" / ") };
      node = node.parentId ? byId.get(node.parentId) : undefined;
    }
  }
  const isSystem = (id: string) =>
    JSON.parse(
      roles.find((r) => r.id === id)?.permissionsJson || "[]",
    ).includes("system.admin");
  const owner = chart(unitId)?.owner;
  const canExpand =
    owner?.type === "شرکت مادر" && (scope.includes("*") || scope.length > 1);
  const candidate = {
    roleId,
    unitId,
    company: canExpand && group ? null : owner?.name,
  };
  function matches(slot: Slot, other: Slot) {
    return (
      slot.roleId === other.roleId &&
      slot.unitId === other.unitId &&
      (slot.company ?? null) === (other.company ?? null)
    );
  }
  function changeMode(next: typeof mode) {
    setMode(next);
    setRoleId("");
    setUnitId("");
    setGroup(false);
    setQuery("");
  }
  function add(slot: Slot) {
    if (selected.some((current) => matches(current, slot))) return;
    setSelected([...selected, slot]);
    changeMode(null);
  }
  function describe(slot: Slot) {
    const roleName =
      roles.find((r) => r.id === slot.roleId)?.name ?? "نقش غیرفعال";
    const path = chart(slot.unitId);
    const unitName = slot.unitId && byId.get(slot.unitId)?.name;
    const label =
      slot.company ||
      path?.owner.name ||
      (isSystem(slot.roleId) ? "سراسری" : "بدون واحد");
    const detail = [label, unitName !== label && unitName]
      .filter(Boolean)
      .join(" · ");
    const conflict = isSystem(slot.roleId) && !!(slot.unitId || slot.company);
    return { roleName, detail, path: path?.label, conflict };
  }
  function details(slot: Slot) {
    const { roleName, detail, path, conflict } = describe(slot);
    return (
      <span className="min-w-0 flex-1 break-words text-right" title={path}>
        <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
          {roleName}
        </span>
        <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">
          {detail}
          {!slot.company && slot.unitId && " · محدوده نقش"}
        </span>
        {conflict && (
          <span className="block text-xs text-amber-700 dark:text-amber-300">
            تداخل با مجوز مدیر کل سامانه
          </span>
        )}
      </span>
    );
  }
  const normalize = (value: string) =>
    value
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[آأإ]/g, "ا")
      .replace(/[‌\s]+/g, "")
      .toLowerCase();
  const includes = (label: string) =>
    normalize(label).includes(normalize(query));
  const options = data.positions.filter((p) => {
    if (
      !roles.some((r) => r.id === p.roleId) ||
      selected.some((s) => matches(s, p))
    )
      return false;
    const text = describe(p);
    if (text.conflict || (!p.unitId && !isSystem(p.roleId))) return false;
    return includes([text.roleName, text.detail, text.path].join(" "));
  });
  const units = data.units.filter((unit) => {
    const path = chart(unit.id);
    return (
      path &&
      (scope.includes("*") || scope.includes(path.owner.name)) &&
      includes(path.label)
    );
  });
  const row = "flex w-full min-w-0 items-center gap-3 px-3 py-2 text-right";
  const option =
    row +
    " hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 dark:hover:bg-slate-700";
  return (
    <>
      <legend className="sr-only">جایگاه‌های سازمانی</legend>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm">
          جایگاه‌ها ({selected.length.toLocaleString("fa-IR")})
        </strong>
        <button
          type="button"
          className={secondary}
          aria-expanded={!!mode}
          onClick={(e) => {
            const field = e.currentTarget.closest("fieldset");
            if (!mode)
              requestAnimationFrame(() =>
                field?.scrollIntoView({ block: "start" }),
              );
            changeMode(mode ? null : "existing");
          }}
        >
          {mode ? <X size={15} /> : <Plus size={15} />}{" "}
          {mode ? "بستن" : "افزودن جایگاه"}
        </button>
      </div>
      {mode && (
        <div className="mb-3 space-y-3 rounded-xl border border-sky-200 bg-slate-50 p-3 dark:border-slate-600 dark:bg-slate-900">
          <div className="flex gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
            {(["existing", "new"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className="flex-1 rounded-md py-2 text-xs font-medium aria-pressed:bg-white aria-pressed:text-sky-800 aria-pressed:shadow-sm dark:aria-pressed:bg-sky-900 dark:aria-pressed:text-white"
                aria-pressed={mode === tab}
                onClick={() => changeMode(tab)}
              >
                {tab === "existing" ? "جایگاه موجود" : "تعریف جایگاه جدید"}
              </button>
            ))}
          </div>
          {mode === "new" && (
            <Field label="نقش جایگاه">
              <select
                className={input}
                value={roleId}
                onChange={(e) => {
                  setRoleId(e.target.value);
                  setUnitId("");
                  setGroup(false);
                  setQuery("");
                }}
              >
                <option value="">انتخاب نقش</option>
                {roles
                  .filter((r) => !isSystem(r.id))
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          {(mode === "existing" || role) && (
            <>
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute right-3 top-3.5 text-slate-400"
                />
                <input
                  type="search"
                  autoFocus
                  aria-label="جستجوی جایگاه"
                  value={query}
                  className={input + " !pr-10"}
                  placeholder={
                    mode === "existing"
                      ? "جستجوی نقش، شرکت یا واحد"
                      : "جستجوی شرکت یا واحد"
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="max-h-56 divide-y divide-slate-200 overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface dark:divide-slate-700">
                {mode === "existing"
                  ? options.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        className={option}
                        onClick={() => add(p)}
                      >
                        {details(p)}
                        <Plus size={17} className="shrink-0 text-brand" />
                      </button>
                    ))
                  : units.map((u) => (
                      <button
                        type="button"
                        key={u.id}
                        className={option}
                        aria-pressed={unitId === u.id}
                        onClick={() => {
                          setUnitId(u.id);
                          setGroup(false);
                        }}
                      >
                        <span className="min-w-0 flex-1 break-words text-sm">
                          {u.name}
                          <span className="mt-1 block text-xs leading-5 text-muted">
                            {chart(u.id)?.label}
                          </span>
                        </span>
                        {unitId === u.id && <Check size={17} />}
                      </button>
                    ))}
                {!(mode === "existing" ? options : units).length && (
                  <p className="p-4 text-center text-xs text-muted">
                    موردی پیدا نشد
                  </p>
                )}
              </div>
            </>
          )}
          {mode === "new" && owner && (
            <>
              <p className="break-words text-xs leading-5">
                {chart(unitId)?.label}
              </p>
              {canExpand && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={group}
                    onChange={(e) => setGroup(e.target.checked)}
                  />
                  تمام شرکت‌های مجاز نقش
                </label>
              )}
              <button
                type="button"
                className={secondary}
                disabled={selected.some((p) => matches(p, candidate))}
                onClick={() => add(candidate)}
              >
                افزودن به فهرست
              </button>
            </>
          )}
        </div>
      )}
      <ul className="divide-y divide-slate-200 rounded-xl border border-line dark:divide-slate-700">
        {selected.map((slot, index) => (
          <li className={row} key={slot.id ?? index}>
            <input
              type="hidden"
              name="positions"
              value={JSON.stringify(slot)}
            />
            {details(slot)}
            <button
              type="button"
              className="shrink-0 rounded-md p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950"
              title="حذف انتساب"
              aria-label={"حذف انتساب " + describe(slot).roleName}
              onClick={() =>
                setSelected(selected.filter((_, n) => n !== index))
              }
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
