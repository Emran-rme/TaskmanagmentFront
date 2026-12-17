export const preferenceKey = (userId: number) => "tm-appearance-" + userId;
export function prefersClassic(userId?: number) {
  try {
    return (
      userId != null &&
      localStorage.getItem(preferenceKey(userId)) === "classic"
    );
  } catch {
    return false;
  }
}
function currentView() {
  try {
    const session = JSON.parse(localStorage.getItem("tm-session") || "null");
    return prefersClassic(session?.user?.id);
  } catch {
    return false;
  }
}
export const classicView = currentView();
