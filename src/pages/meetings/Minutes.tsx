import { Check, ClipboardList, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import DatePicker from "../../components/JalaliDatePicker";
import { agendaOf, type Row, type Minute } from "./model";
export function Minutes({
  touched,
  warn,
  row,
  options,
  save,
}: {
  row: Row;
  options: (ids: number[]) => React.ReactNode;
  touched: () => void;
  warn: (v: string) => void;
  save: (m: Minute[]) => void;
}) {
  const d = row.doc.draft;
  const agenda = agendaOf(d);
  const [list, set] = useState<Minute[]>(() =>
    agenda.map(
      (a) =>
        row.doc.minutes.find((m) => m.agendaId === a.id) ?? {
          agendaId: a.id,
          summary: "",
          decisions: [],
        },
    ),
  );
  function change(index: number, patch: Partial<Minute>) {
    touched();
    set((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  function changeDecision(
    index: number,
    id: string,
    patch: Partial<Minute["decisions"][number]>,
  ) {
    change(index, {
      decisions: list[index].decisions.map((d) =>
        d.id === id ? { ...d, ...patch } : d,
      ),
    });
  }
  const total = list.reduce((count, item) => count + item.decisions.length, 0);
  const number = (n: number) => n.toLocaleString("fa-IR");
  const field =
    "focus-visible:!border-sky-500 focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-sky-500/20";

  return (
    <form
      className="mt-5 space-y-4 border-t border-line pt-4 text-ink"
      onSubmit={(e) => {
        e.preventDefault();
        if (list.some((m) => m.decisions.some((r) => !r.due)))
          return warn("مهلت هر مصوبه را مشخص کنید.");
        save(list.filter((x) => x.summary.trim() || x.decisions.length));
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="!text-base">تدوین صورت‌جلسه</h2>
        <span
          className="rounded-full bg-tint px-3 py-1 text-xs font-medium text-brand"
          aria-live="polite"
        >
          {number(total)} مصوبه
        </span>
      </div>
      {list.map((m, i) => (
        <div
          key={m.agendaId}
          className={i ? "space-y-3 border-t border-line pt-4" : "space-y-3"}
        >
          <label className="!mb-0">
            {d.agenda.length ? (
              <span className="flex items-center gap-2">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-tint text-xs text-brand">
                  {number(i + 1)}
                </span>
                {agenda[i].title}
              </span>
            ) : (
              "جمع‌بندی کلی"
            )}
            <textarea
              className={`!mt-2 !min-h-20 !leading-6 ${field}`}
              rows={2}
              placeholder="خلاصهٔ بحث و نتیجهٔ جلسه را بنویسید…"
              value={m.summary}
              onChange={(e) => change(i, { summary: e.target.value })}
            />
          </label>
          {m.decisions.map((r, j) => (
            <div
              key={r.id}
              role="group"
              aria-labelledby={`decision-${r.id}`}
              className="space-y-3 rounded-xl border border-line bg-canvas p-3 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  id={`decision-${r.id}`}
                  htmlFor={`text-${r.id}`}
                  className="!mb-0 !flex items-center gap-2"
                >
                  <ClipboardList
                    size={16}
                    className="text-brand"
                    aria-hidden="true"
                  />
                  مصوبه {number(j + 1)}
                </label>
                <button
                  type="button"
                  className="!min-h-8 !border-0 !bg-transparent !px-2 !text-xs !text-muted hover:!bg-rose-100 hover:!text-rose-700 dark:hover:!bg-rose-950 dark:hover:!text-rose-300"
                  aria-label={`حذف مصوبه ${number(j + 1)}`}
                  onClick={() =>
                    change(i, {
                      decisions: m.decisions.filter((item) => item.id !== r.id),
                    })
                  }
                >
                  <Trash2 size={14} aria-hidden="true" />
                  حذف
                </button>
              </div>
              <textarea
                id={`text-${r.id}`}
                required
                rows={2}
                className={`!min-h-16 !leading-6 ${field}`}
                placeholder="متن مصوبه را بنویسید…"
                value={r.text}
                onChange={(e) =>
                  changeDecision(i, r.id, { text: e.target.value })
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="!mb-0 min-w-0">
                  مسئول اجرا
                  <select
                    className={`!mt-1.5 !h-10 min-w-0 ${field}`}
                    required
                    value={r.responsible || ""}
                    onChange={(e) =>
                      changeDecision(i, r.id, { responsible: +e.target.value })
                    }
                  >
                    {options(d.members)}
                  </select>
                </label>
                <div
                  role="group"
                  aria-label="مهلت اجرا"
                  className="text-[13px] font-medium [&_button]:!mt-1.5 [&_button]:!h-10 [&_button]:!min-h-10"
                >
                  مهلت اجرا
                  <DatePicker
                    name={r.id}
                    label="انتخاب تاریخ"
                    defaultValue={r.due}
                    onChange={(due) => changeDecision(i, r.id, { due })}
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="!border-dashed !bg-transparent hover:!bg-tint"
            onClick={() =>
              change(i, {
                decisions: [
                  ...m.decisions,
                  {
                    id: crypto.randomUUID(),
                    text: "",
                    responsible: 0,
                    due: "",
                  },
                ],
              })
            }
          >
            <Plus size={16} aria-hidden="true" />
            افزودن مصوبه
          </button>
        </div>
      ))}
      <div className="flex justify-end border-t border-line pt-3">
        <button type="submit" className="primary !min-h-10 w-full sm:w-auto">
          <Check size={16} aria-hidden="true" />
          {total ? "ثبت صورت‌جلسه و ایجاد وظایف" : "ثبت صورت‌جلسه"}
        </button>
      </div>
    </form>
  );
}
