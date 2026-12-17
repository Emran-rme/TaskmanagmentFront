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
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (list.some((m) => m.decisions.some((r) => !r.due)))
          return warn("مهلت هر مصوبه را مشخص کنید.");
        save(list.filter((x) => x.summary.trim() || x.decisions.length));
      }}
    >
      <h2>تدوین صورت‌جلسه</h2>
      {list.map((m, i) => (
        <article key={m.agendaId}>
          <label>
            جمع‌بندی · {agenda[i].title}
            <textarea
              value={m.summary}
              onChange={(e) => {
                change(i, { summary: e.target.value });
              }}
            />
          </label>
          {m.decisions.map((r, j) => (
            <section key={r.id}>
              <label>
                مصوبه {j + 1}
                <input
                  required
                  value={r.text}
                  onChange={(e) => {
                    changeDecision(i, r.id, { text: e.target.value });
                  }}
                />
              </label>
              <label>
                مسئول اجرا
                <select
                  required
                  value={r.responsible || ""}
                  onChange={(e) => {
                    changeDecision(i, r.id, { responsible: +e.target.value });
                  }}
                >
                  {options(d.members)}
                </select>
              </label>
              <DatePicker
                name={r.id}
                label="مهلت اجرا"
                defaultValue={r.due}
                onChange={(due) => changeDecision(i, r.id, { due })}
              />
              <button
                type="button"
                onClick={() => {
                  change(i, {
                    decisions: m.decisions.filter((item) => item.id !== r.id),
                  });
                }}
              >
                حذف مصوبه
              </button>
            </section>
          ))}
          <button
            type="button"
            onClick={() => {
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
              });
            }}
          >
            ＋ افزودن مصوبه
          </button>
        </article>
      ))}
      <button className="primary">ثبت صورت‌جلسه و ایجاد وظایف مصوبات</button>
    </form>
  );
}
