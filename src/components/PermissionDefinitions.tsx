import { useState } from "react";
import GrantSwitches from "./GrantSwitches";
import { Card, Field, input, button, ErrorBox } from "./ui";
import { useMutateMutation, errorText } from "../store";

export interface PermissionDefinition {
  key: string;
  label: string;
  operationsJson: string | null;
}

export default function PermissionDefinitions({ definitions }: { definitions: PermissionDefinition[] }) {
  const [selected, setSelected] = useState("");
  const [feedback, setFeedback] = useState("");
  const [mutate, { isLoading, error }] = useMutateMutation();
  const current = definitions.find(p => p.key === selected);
  const items = definitions.filter(p => p.operationsJson === null && p.key !== "system.admin")
    .map(p => ({ value: p.key, label: p.label }));
  return <Card title="تعریف و ویرایش مجوز">
    <Field label="مجوز">
      <select className={input} value={selected} onChange={e => { setSelected(e.target.value); setFeedback(""); }}>
        <option value="">مجوز جدید</option>
        {definitions.filter(p => p.operationsJson !== null).map(p =>
          <option key={p.key} value={p.key}>{p.label}</option>)}
      </select>
    </Field>
    <form key={current?.key ?? "new"} className="space-y-4 mt-4" onSubmit={async e => {
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      setFeedback("");
      try {
        const saved = await mutate({
          url: current ? "master/permissions/" + current.key : "master/permissions",
          method: current ? "PUT" : "POST",
          body: { label: form.get("label"), operations: form.getAll("operations") }
        }).unwrap();
        setSelected(saved.key);
        setFeedback("مجوز ذخیره شد.");
      } catch { /* The mutation error is displayed below. */ }
    }}>
      <Field label="نام مجوز">
        <input className={input} name="label" required maxLength={120} defaultValue={current?.label} />
      </Field>
      <GrantSwitches name="operations" items={items} disabled={isLoading}
        defaultValues={JSON.parse(current?.operationsJson ?? "[]")} />
      <button className={button} disabled={isLoading}>ذخیره مجوز</button>
      {error && <ErrorBox message={errorText(error)} />}
      {feedback && <p role="status">{feedback}</p>}
    </form>
  </Card>;
}
