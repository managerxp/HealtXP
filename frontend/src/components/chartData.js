// Turns the existing chart props into what the Bklit charts need. Plain functions, tested in chartData.test.mjs.
export const num = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

const bound = (spec, data, pad) => {
  if (typeof spec === "number") return spec;
  const plus = /^data(Min|Max)\s*\+\s*([\d.]+)$/.exec(spec || "");
  return plus ? data + Number(plus[2]) : data + pad;
};

// The value range of one axis. Every reading and every normal-range line stays inside it, so nothing is cut off.
export function axisRange(values, spec) {
  const known = values.filter((v) => v !== null);
  if (!known.length) return [0, 1];
  const min = Math.min(...known), max = Math.max(...known);
  const pad = (max - min) * 0.1 || Math.abs(max) * 0.1 || 1;
  const lo = spec ? bound(spec[0], min, -pad) : Math.min(0, min);
  const hi = spec ? bound(spec[1], max, pad) : max + Math.abs(max) * 0.1;
  const range = [Math.min(lo, min), Math.max(hi, max)];
  return range[0] === range[1] ? [range[0], range[0] + 1] : range;
}
