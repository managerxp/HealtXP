// The lab report as movable blocks, three ready looks, and where to cut the pages.
export const BLOCKS = [
  ["header", "Hospital name and logo"],
  ["awards", "Awards and certificates"],
  ["title", "Report title"],
  ["patient", "Patient details"],
  ["results", "Test results"],
  ["notes", "Doctor's notes"],
  ["signature", "Signature and QR code"],
  ["contact", "Address and phone strip"],
];
const IDS = BLOCKS.map(([id]) => id);

// a look is only a set of the settings the report already understands
export const LOOKS = {
  classic: { name: "Classic", hint: "Plain lines, like a diagnostic centre", primary_color: "#0b5cab", font_family: "'Times New Roman', serif",
    table: { border_style: "minimal", border_color: "#222222", header_bg: "#ffffff", header_text_color: "#111111", density: "compact", abnormal_style: "bold_red", show_status: false }, patient: { layout_style: "clean_underline", border_color: "#222222" } },
  modern: { name: "Modern", hint: "Coloured headings, easy to scan", primary_color: "#6d28d9", font_family: "'Helvetica Neue', Arial, sans-serif",
    table: { border_style: "horizontal_lines", border_color: "#e2e8f0", header_bg: "#f5f3ff", header_text_color: "#3b0764", density: "regular", abnormal_style: "badge_pill", show_status: true }, patient: { layout_style: "card_modern", border_color: "#e2e8f0" } },
  boxed: { name: "Boxed", hint: "Every value in its own box", primary_color: "#0f766e", font_family: "'Helvetica Neue', Arial, sans-serif",
    table: { border_style: "full_grid", border_color: "#cbd5e1", header_bg: "#f1f5f9", header_text_color: "#111111", density: "compact", abnormal_style: "highlight_row", show_status: true }, patient: { layout_style: "bordered_grid", border_color: "#cbd5e1" } },
};

// whatever was saved, every block appears exactly once
export function layoutOf(template) {
  const saved = template?.table_format_config?.layout || {};
  const order = [...new Set([...(saved.order || []).filter((id) => IDS.includes(id)), ...IDS])];
  return { look: saved.look || "", order, hidden: saved.hidden || [], barcode: saved.barcode !== false, qr: saved.qr !== false };
}

export function withLayout(template, change) {
  return { ...template, table_format_config: { ...template.table_format_config, layout: { ...layoutOf(template), ...change } } };
}

export function withLook(template, key) {
  const look = LOOKS[key];
  return withLayout({
    ...template, primary_color: look.primary_color, font_family: look.font_family,
    table_format_config: { ...template.table_format_config, ...look.table },
    patient_card_format_config: { ...template.patient_card_format_config, ...look.patient },
  }, { look: key });
}

export function move(order, from, to) {
  if (to < 0 || to >= order.length || from === to) return order;
  const next = order.filter((_, i) => i !== from);
  next.splice(to, 0, order[from]);
  return next;
}

// Pages for a tall report: [start, end] pairs, cutting at the last row edge that fits.
export function pageBreaks(total, page, edges) {
  const pages = [];
  let start = 0;
  while (total - start > page + 1) {
    const fit = edges.filter((e) => e > start + page * 0.4 && e <= start + page);
    const end = fit.length ? Math.max(...fit) : start + page;
    pages.push([start, end]);
    start = end;
  }
  pages.push([start, total]);
  return pages;
}
