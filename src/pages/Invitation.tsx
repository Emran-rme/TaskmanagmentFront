import { createRoot } from "react-dom/client";
import { CalendarCheck, CalendarX, LoaderCircle } from "lucide-react";

export async function acceptInvitation() {
  const token = location.hash.slice(1);
  const root = createRoot(document.getElementById("root")!);
  function show(
    message: string,
    state: "ok" | "failed" | "waiting",
    retry = false,
  ) {
    const Icon =
      state === "ok"
        ? CalendarCheck
        : state === "waiting"
          ? LoaderCircle
          : CalendarX;
    root.render(
      <main dir="rtl" className="grid min-h-screen place-items-center p-4">
        <section className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center text-ink shadow-sm">
          <Icon
            size={34}
            className={
              "mx-auto mb-4 " +
              (state === "waiting"
                ? "animate-spin text-brand"
                : state === "ok"
                  ? "text-emerald-500"
                  : "text-amber-500")
            }
          />
          <h1 className="font-bold" role="status">
            {message}
          </h1>
          {retry && (
            <button
              className="mt-4 text-brand"
              onClick={() => location.reload()}
            >
              تلاش دوباره
            </button>
          )}
        </section>
      </main>,
    );
  }
  if (!token) return show("پیوند دعوت ناقص است.", "failed");
  show("در حال ثبت حضور…", "waiting");
  if (document.visibilityState === "hidden")
    await new Promise<void>((resolve) => {
      function visible() {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", visible);
        resolve();
      }
      document.addEventListener("visibilitychange", visible);
    });
  try {
    const result = await fetch("/api/meeting-invitations/accept", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(15000),
    });
    if (result.status === 404)
      return show("پیوند دعوت نامعتبر، لغو شده یا منقضی است.", "failed");
    if (!result.ok) throw new Error();
    const data = await result.json();
    history.replaceState(null, "", "/invitation");
    show(
      data.alreadyAccepted
        ? "حضور شما قبلاً ثبت شده است."
        : "دعوت را پذیرفتید و حضور شما ثبت شد.",
      "ok",
    );
  } catch {
    show("ارتباط با سامانه برقرار نشد.", "failed", true);
  }
}
