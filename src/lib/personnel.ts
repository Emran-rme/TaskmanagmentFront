export type Person = {
  name: string;
  code: string;
  status: string;
  position: string;
  id: string;
};
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
    .replace(/[\s‌]+/g, "");
export function matches(p: Person, q: string) {
  return normalize([p.name, p.code, p.position, p.status].join(" ")).includes(
    normalize(q),
  );
}
