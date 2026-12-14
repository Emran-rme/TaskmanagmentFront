type CompanyChoice = {
  companies: string[];
  companyTree?: { name: string; type: string; parentId?: string | null }[];
};

export function activeCompany(role: CompanyChoice, selection = "") {
  const allowed = new Set(role.companies);
  if (selection && allowed.has(selection)) return selection;
  if (allowed.has("*")) return "*";
  const roots = (role.companyTree ?? []).filter(
    (node) => !node.parentId && allowed.has(node.name),
  );
  return (
    roots.find((node) => node.type === "شرکت مادر")?.name ??
    (roots.length === 1 ? roots[0].name : role.companies[0]) ??
    ""
  );
}
