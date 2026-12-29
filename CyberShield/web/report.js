import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { at, detail } from "./model.js";
export async function download(view, selected, demo) {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page, y;
  const navy = rgb(0.06, 0.12, 0.19),
    teal = rgb(0.02, 0.42, 0.37);
  function start() {
    page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 777, width: 595, height: 65, color: navy });
    page.drawText(
      "CyberShield   /   " +
        (selected ? "Incident report" : "Security summary"),
      { x: 42, y: 801, size: 16, font: bold, color: rgb(1, 1, 1) },
    );
    page.drawText(
      (demo ? "Fictional campus exercise" : "Local lab records") +
        "     |     " +
        at(view.end) +
        "     |     Page " +
        doc.getPageCount(),
      { x: 42, y: 25, size: 9, font: regular, color: navy },
    );
    y = 740;
  }
  function line(value, header = false) {
    const font = header ? bold : regular,
      size = header ? 13 : 10;
    if (header) y -= 10;
    let text = "";
    const draw = () => {
      if (y < 60) start();
      page.drawText(text, {
        x: 42,
        y,
        size,
        font,
        color: header ? teal : navy,
      });
      y -= header ? 22 : 16;
      text = "";
    };
    for (const word of String(value)
      .replace(/[^\x20-\x7e\xa0-\xff]/g, " ")
      .split(/\s+/)) {
      if (font.widthOfTextAtSize(text + word, size) > 503 && text) draw();
      for (const c of word + " ") {
        if (font.widthOfTextAtSize(text + c, size) > 503) draw();
        text += c;
      }
    }
    draw();
  }
  start();
  if (!selected) {
    line(view.campus + " / Last " + view.hours + " hours", true);
    line(
      view.events.length +
        " events | " +
        view.alerts.length +
        " alerts | " +
        view.active.length +
        " open",
    );
  }
  const list = selected ? [selected] : view.alerts;
  for (const a of list) {
    if (y < 180) start();
    line(a.id + "   " + a.title, true);
    line([a.level, a.status, a.owner, a.campus, a.rule].join("   /   "));
    line(at(a.ts) + "   |   " + a.src + " to " + a.host);
    line(a.reason);
    if (selected) {
      line("Suggested review", true);
      line(a.next);
      line("Evidence", true);
      for (const id of a.evidence) {
        const e = view.raw.events.find((e) => e.id === id);
        if (e) line(at(e.ts) + "  #" + id + "  " + e.kind + "  " + detail(e));
      }
      line("Investigation history", true);
      const records = view.history.filter((i) => i.ref === a.id);
      if (!records.length) line("No analyst updates yet.");
      for (const h of records.reverse()) {
        line(at(h.ts) + "    " + h.actor + " / " + h.action);
        if (h.note) line(h.note);
      }
    }
  }
  const blob = new Blob([await doc.save()], { type: "application/pdf" });
  const el = document.createElement("a");
  el.download = "CyberShield-" + (selected?.id ?? "summary") + ".pdf";
  el.href = URL.createObjectURL(blob);
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
}
