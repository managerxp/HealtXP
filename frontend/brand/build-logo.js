// Builds the HealthXP logo system (Hex framework) as pure-path SVGs: no fonts, masks or filters.
const fs = require("fs");
const path = require("path");
const opentype = require("opentype.js");

const OUT = process.argv[2] || path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });

const C = { blue: "#155EEF", teal: "#12B8A6", navy: "#102A43", white: "#FFFFFF", black: "#000000" };

// ---- Symbol: "Hex framework" ----
// A hexagon (structure, systems) with a cross cut through it, and one teal facet along the
// top-right edge, split from the body by a thin channel. Pure paths: no masks or clips.
const R = 5;      // hexagon corner radius
const GAP = 2.4;  // channel between the facet and the body
const FACET = 8;   // facet depth from the top-right edge
const HEX = [0, 1, 2, 3, 4, 5].map((i) => { const t = (-90 + 60 * i) * Math.PI / 180; return [32 + 29 * Math.cos(t), 32 + 29 * Math.sin(t)]; });
function rounded(poly, r) { // fillet every (convex) corner, any angle
  const out = [];
  poly.forEach((v, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    const u = (p) => { const dx = p[0] - v[0], dy = p[1] - v[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
    const ua = u(a), ub = u(b);
    const th = Math.acos(ua[0] * ub[0] + ua[1] * ub[1]);
    const t = r / Math.tan(th / 2), h = r / Math.sin(th / 2);
    const bis = [ua[0] + ub[0], ua[1] + ub[1]], bl = Math.hypot(...bis);
    const c = [v[0] + bis[0] / bl * h, v[1] + bis[1] / bl * h];
    const p1 = [v[0] + ua[0] * t, v[1] + ua[1] * t], p2 = [v[0] + ub[0] * t, v[1] + ub[1] * t];
    const t0 = Math.atan2(p1[1] - c[1], p1[0] - c[0]);
    let dt = Math.atan2(p2[1] - c[1], p2[0] - c[0]) - t0;
    while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
    for (let k = 0; k <= 10; k++) { const q = t0 + dt * k / 10; out.push([c[0] + r * Math.cos(q), c[1] + r * Math.sin(q)]); }
  });
  return out;
}
function clip(poly, keep) { // Sutherland-Hodgman against one half-plane: keep(p) >= 0
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const fa = keep(a), fb = keep(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  }
  return out;
}
const hex = rounded(HEX, R);
// distance inward from the top-right edge (HEX[0] -> HEX[1])
const e = [HEX[1][0] - HEX[0][0], HEX[1][1] - HEX[0][1]], el = Math.hypot(...e), n = [-e[1] / el, e[0] / el];
const depth = (p) => n[0] * (p[0] - HEX[0][0]) + n[1] * (p[1] - HEX[0][1]);
const facet = clip(hex, (p) => FACET - GAP / 2 - depth(p));
const body = clip(hex, (p) => depth(p) - (FACET + GAP / 2));
const ARM = 9, LEN = 26, A2 = ARM / 2, L2 = LEN / 2;
const hole = [[32-A2,32-L2],[32+A2,32-L2],[32+A2,32-A2],[32+L2,32-A2],[32+L2,32+A2],[32+A2,32+A2],[32+A2,32+L2],[32-A2,32+L2],[32-A2,32+A2],[32-L2,32+A2],[32-L2,32-A2],[32-A2,32-A2]];
const pts = (poly) => "M" + poly.map((p) => p.map((v) => +v.toFixed(2)).join(" ")).join("L") + "Z";
const symbol = (fa, fb) => `<path fill-rule="evenodd" d="${pts(body)} ${pts(hole)}" fill="${fa}"/><path d="${pts(facet)}" fill="${fb}"/>`;
const halfA = body, halfB = facet; // for the bounds self-check below
// the cross must stay clear of the facet channel
if (Math.min(...hole.map(depth)) <= FACET + GAP / 2) throw new Error("cross touches the facet");

// ---- Wordmark: "Health" semibold + "XP" extrabold, outlined ----
const f600 = opentype.loadSync(path.join(__dirname, "fonts/pjs-600.ttf"));
const f800 = opentype.loadSync(path.join(__dirname, "fonts/pjs-800.ttf"));
const SIZE = 100, TRACK = -1.2;
function run(font, text, x) {
  let d = "", cx = x;
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    d += g.getPath(cx, 0, SIZE).toPathData(2);
    cx += g.advanceWidth * SIZE / font.unitsPerEm + TRACK;
  }
  return { d, end: cx };
}
const health = run(f600, "Health", 0);
const xp = run(f800, "XP", health.end + 1.5);
const capH = f600.tables.os2.sCapHeight * SIZE / f600.unitsPerEm; // baseline 0, caps reach -capH
const wordW = xp.end;
const word = (hFill, xFill) => `<path d="${health.d}" fill="${hFill}"/><path d="${xp.d}" fill="${xFill}"/>`;

// ---- Lockups ----
function horizontal(sym, hFill, xFill, bg) {
  // symbol height 64 matches ~1.45x cap height; wordmark scaled so caps = 30
  const s = 30 / capH, gap = 18, w = 64 + gap + wordW * s, h = 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h}" width="${(w * 2).toFixed(0)}" height="${h * 2}"><title>HealthXP</title>${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}${sym}<g transform="translate(${64 + gap} ${(32 + 15).toFixed(2)}) scale(${s.toFixed(4)})">${word(hFill, xFill)}</g></svg>`;
}
function stacked(sym, hFill, xFill, bg) {
  const s = 30 / capH, ww = wordW * s, w = Math.max(ww, 96) + 8, symSize = 96;
  const h = symSize + 26 + 30 + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h}" width="${(w * 2).toFixed(0)}" height="${h * 2}"><title>HealthXP</title>${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}<g transform="translate(${((w - symSize) / 2).toFixed(2)} 0) scale(1.5)">${sym}</g><g transform="translate(${((w - ww) / 2).toFixed(2)} ${symSize + 26 + 30}) scale(${s.toFixed(4)})">${word(hFill, xFill)}</g></svg>`;
}
const mark = (sym, bg, rx) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256"><title>HealthXP</title>${bg ? `<rect width="64" height="64" rx="${rx}" fill="${bg}"/><g transform="translate(9.6 9.6) scale(0.7)">${sym}</g>` : sym}</svg>`;

const files = {
  "healthxp-logo-primary.svg": stacked(symbol(C.blue, C.teal), C.navy, C.blue),
  "healthxp-logo-horizontal.svg": horizontal(symbol(C.blue, C.teal), C.navy, C.blue),
  "healthxp-logo-horizontal-dark.svg": horizontal(symbol(C.blue, C.teal), C.white, "#7FA8FF"),
  "healthxp-logo-horizontal-white.svg": horizontal(symbol(C.white, C.white), C.white, C.white),
  "healthxp-logo-horizontal-black.svg": horizontal(symbol(C.black, C.black), C.black, C.black),
  "healthxp-logo-horizontal-mono.svg": horizontal(symbol(C.navy, C.navy), C.navy, C.navy),
  "healthxp-symbol.svg": mark(symbol(C.blue, C.teal)),
  "healthxp-symbol-white.svg": mark(symbol(C.white, C.white)),
  "healthxp-app-icon.svg": mark(symbol(C.white, "#5FE3D3"), C.navy, 14),
  "healthxp-app-icon-light.svg": mark(symbol(C.blue, C.teal), C.white, 14),
};
for (const [n, s] of Object.entries(files)) fs.writeFileSync(path.join(OUT, n), s);
console.log("wrote", Object.keys(files).length, "files to", OUT, "| wordmark width", wordW.toFixed(1), "capH", capH.toFixed(1));

// quick self-check: both halves exist and stay inside the 64 box once stroked
for (const p of [halfA, halfB]) {
  if (p.length < 3) throw new Error("empty half");
  for (const [x, y] of p) if (x < 0 || y < 0 || x > 64 || y > 64) throw new Error("symbol overflows box");
}
