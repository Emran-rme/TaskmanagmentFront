import type { Task } from "./types";
import { iso, jalali, parse } from "./jalali";

export async function exportChart(
  format: "png" | "pdf",
  tasks: Task[],
  title: string,
  ticks: number[],
  min: number,
  range: number,
) {
  await document.fonts.ready;
  const font = getComputedStyle(document.body).fontFamily;
  const w = 1680,
    step = 60,
    header = 134,
    plot = 1170;

  const x = (day: number) => plot - ((day - min) * plot) / range;
  function render(rows: Task[], page: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = header + step * rows.length + 32;
    const g = c.getContext("2d")!;
    g.direction = "rtl";
    g.textAlign = "right";
    function label(
      value: string,
      right: number,
      top: number,
      size = 18,
      color = "#172554",
      max = 440,
    ) {
      g.font = size + "px " + font;
      g.fillStyle = color;
      g.fillText(value, right, top, max);
    }
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, c.height);
    g.fillStyle = "#172554";
    g.fillRect(0, 0, w, 78);
    label("گانت پروژه  /  " + title, w - 28, 49, 26, "white", 1050);
    label(
      jalali(iso(new Date(min))) +
        "  تا  " +
        jalali(iso(new Date(min + range - 86400000))),
      520,
      47,
      19,
      "white",
    );
    label("عنوان وظیفه و پیشرفت", w - 28, 116);
    rows.forEach((_, i) => {
      if (i % 2 === 0) {
        g.fillStyle = "#f1f5f9";
        g.fillRect(0, header + i * step, w, step);
      }
    });
    let last = Infinity;
    for (const t of ticks) {
      const right = x(t);
      if (last - right < 130 || right < 130) continue;
      last = right;
      g.fillStyle = "#cbd5e1";
      g.fillRect(right, 88, 1, c.height - header + 14);
      label(jalali(iso(new Date(t))), right - 8, 116, 16);
    }
    rows.forEach((t, i) => {
      const y = header + i * step;
      label(t.title, w - 28, y + 25, 18);
      label(
        jalali(t.start) +
          "  تا  " +
          jalali(t.due) +
          "    •    " +
          t.progress +
          "٪",
        w - 28,
        y + 48,
        15,
        "#475569",
      );
      const right = x(+parse(t.start)),
        len = Math.max(3, right - x(+parse(t.due) + 86400000));
      g.fillStyle = t.blocker ? "#fecdd3" : "#bae6fd";
      g.fillRect(right - len, y + 19, len, 22);
      g.fillStyle = t.blocker ? "#e11d48" : "#0284c7";
      g.fillRect(
        right - (len * t.progress) / 100,
        y + 19,
        (len * t.progress) / 100,
        22,
      );
    });
    label("صفحه " + page, w - 28, c.height - 8, 14);
    return c;
  }
  if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "pt",
      format: "a4",
    });
    for (let i = 0; i < tasks.length; i += 16) {
      if (i) pdf.addPage();
      const c = render(tasks.slice(i, i + 16), 1 + i / 16);
      pdf.addImage(
        c.toDataURL("image/png"),
        "PNG",
        10,
        10,
        820,
        (820 * c.height) / w,
        undefined,
        "FAST",
      );
    }
    pdf.save("gantt.pdf");
  } else {
    for (let i = 0; i < tasks.length; i += 120) {
      const page = 1 + i / 120,
        c = render(tasks.slice(i, i + 120), page);
      const blob = await new Promise<Blob | null>((resolve) =>
        c.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("ساخت تصویر ممکن نیست.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "gantt-" + page + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }
  }
}
