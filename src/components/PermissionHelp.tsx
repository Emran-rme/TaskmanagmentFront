import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

export default function PermissionHelp({
  label,
  text,
}: {
  label: string;
  text: string;
}) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const pinned = useRef(false);
  function close() {
    pinned.current = false;
    setBox(null);
  }
  function show() {
    if (anchor.current) setBox(anchor.current.getBoundingClientRect());
  }
  useEffect(() => {
    if (!box) return;
    function dismiss(e: Event) {
      if (!(
        e.target instanceof Node &&
        (anchor.current?.contains(e.target) ||
          document.getElementById(id)?.contains(e.target))
      ))
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    }
    window.addEventListener("keydown", escape, true);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", close);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [box, id]);
  const width = Math.min(300, window.innerWidth - 24);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={"راهنمای " + label}
        aria-describedby={box ? id : undefined}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-sky-50 hover:text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-300"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") show();
        }}
        onPointerLeave={() => {
          if (!pinned.current && document.activeElement !== anchor.current)
            close();
        }}
        onFocus={show}
        onBlur={close}
        onClick={() => {
          if (pinned.current) close();
          else {
            pinned.current = true;
            show();
          }
        }}
      >
        <Info size={16} />
      </button>
      {box &&
        createPortal(
          <div
            role="tooltip"
            dir="rtl"
            id={id}
            className="fixed z-[99999] max-h-[40vh] overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-right text-xs leading-6 text-white shadow-xl dark:border-slate-300 dark:bg-slate-100 dark:text-slate-900"
            style={{
              width,
              left: Math.max(
                12,
                Math.min(
                  box.left + box.width / 2 - width / 2,
                  window.innerWidth - width - 12,
                ),
              ),
              ...(box.top > window.innerHeight / 2
                ? { bottom: window.innerHeight - box.top + 6 }
                : { top: box.bottom + 6 }),
            }}
          >
            <strong className="block">{label}</strong>
            {text}
          </div>,
          anchor.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}
