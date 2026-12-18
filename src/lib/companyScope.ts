export function companyScope(values: string[]) {
  return values.includes("*") ? ["*"] : Array.from(new Set(values));
}

export function changeCompany(
  selected: string[],
  companies: string[],
  value: string,
  checked: boolean,
) {
  if (value === "*") return checked ? ["*"] : [];
  const current = selected.includes("*") ? companies : selected;
  return checked
    ? companyScope([...current, value])
    : current.filter((name) => name !== value);
}
