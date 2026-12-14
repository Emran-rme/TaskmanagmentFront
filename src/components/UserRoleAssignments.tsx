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
  roles: { id: string; name: string; companiesJson: string }[];
  assignments: {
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
          title="پرونده پرسنلی و نقش‌های کاربر"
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
                    roleIds: form.getAll("roleIds"),
                    bindings: form
                      .getAll("roleIds")
                      .map((id) => ({
                        roleId: id,
                        company: form.get("company-" + id) || null,
                        unitId: form.get("unit-" + id) || null,
                      })),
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
              <legend className="mb-3 text-sm font-bold">نقش‌های مجاز</legend>
              <p className="mb-3 text-xs">
                مجوزها از نقش انتخابی می‌آیند. در صورت نیاز، شرکت را به یکی از
                شرکت‌های مجاز نقش محدود کنید و جایگاه همان نقش را مشخص کنید.
              </p>
              {data.roles.filter(r=>!data.projectDutyIds?.includes(r.id)).map((role) => (
                <RoleBinding
                  key={role.id}
                  data={data}
                  role={role}
                  userId={selected.id}
                />
              ))}
            </fieldset>
            <p className="text-xs text-slate-500 sm:col-span-2">
              پس از تغییر نقش، کاربر باید دوباره وارد سامانه شود.
            </p>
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

function RoleBinding({
  data,
  role,
  userId,
}: {
  data: AssignmentData;
  role: AssignmentData["roles"][number];
  userId: number;
}) {
  const link = data.assignments.find(
    (a) => a.userId === userId && a.roleId === role.id,
  );
  const [enabled, toggle] = useState(!!link);
  const [company, setCompany] = useState(link?.company ?? "");
  const [unit, setUnit] = useState(link?.unitId ?? "");
  const scope: string[] = JSON.parse(role.companiesJson);
  const companies = data.units.filter(
    (u) =>
      ["شرکت مادر", "شرکت تابعه"].includes(u.type) &&
      (scope.includes("*") || scope.includes(u.name)),
  );
  const allowed = new Set(
    companies.filter((c) => !company || c.name === company).map((c) => c.id),
  );
  const byId = new Map(data.units.map((u) => [u.id, u]));
  function path(id: string) {
    const seen = new Set<string>(),
      parts: string[] = [];
    let node = byId.get(id);
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      parts.unshift(node.name);
      if (["شرکت مادر", "شرکت تابعه"].includes(node.type))
        return allowed.has(node.id) ? parts.join(" / ") : "";
      node = node.parentId ? byId.get(node.parentId) : undefined;
    }
    return "";
  }
  return (
    <div className="border-b py-3">
      <label>
        <input
          type="checkbox"
          name="roleIds"
          value={role.id}
          checked={enabled}
          onChange={(e) => toggle(e.target.checked)}
        />{" "}
        {role.name}
      </label>
      {enabled && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="محدوده شرکت">
            <select
              className={input}
              name={"company-" + role.id}
              value={company}
              onChange={(e) => {
                setCompany(e.target.value);
                setUnit("");
              }}
            >
              <option value="">تمام محدوده مجاز نقش</option>
              {companies.map((c) => (
                <option key={c.id}>{c.name}</option>
              ))}
              {company && !companies.some((c) => c.name === company) && (
                <option value={company}>خارج از محدوده · {company}</option>
              )}
            </select>
          </Field>
          <Field label="جایگاه سازمانی">
            <select
              className={input}
              name={"unit-" + role.id}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            >
              <option value="">تعیین نشده</option>
              {data.units
                .filter((u) => path(u.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {path(u.id)}
                  </option>
                ))}
              {unit && !path(unit) && (
                <option value={unit}>نیاز به بازبینی جایگاه</option>
              )}
            </select>
          </Field>
        </div>
      )}
    </div>
  );
}
