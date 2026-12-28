// HL7 v2 (2.5): read and write messages, MLLP framing, and the messages HealthXP sends (ADT patient / admit / discharge, ORM lab order)
// and reads (ORU lab result). Pure functions: no database, no network.
// ponytail: one message per frame, no repeating-field or sub-component handling beyond what the five message types below need.
const SB = "\x0b", EB = "\x1c", CR = "\r";

export const frame = (msg) => Buffer.from(SB + msg + EB + CR, "latin1");
// pulls whole messages off a growing buffer; returns [messages, rest]
export function unframe(buf) {
  const out = [];
  for (;;) {
    const s = buf.indexOf(0x0b), e = buf.indexOf(0x1c);
    if (s < 0 || e < s) return [out, s < 0 ? Buffer.alloc(0) : buf.subarray(s)];
    out.push(buf.subarray(s + 1, e).toString("utf8"));
    buf = buf.subarray(e + (buf[e + 1] === 0x0d ? 2 : 1));
  }
}

const ESC = [["\\", "\\E\\"], ["|", "\\F\\"], ["^", "\\S\\"], ["&", "\\T\\"], ["~", "\\R\\"]];
export const esc = (v) => ESC.reduce((s, [c, e]) => s.split(c).join(e), String(v ?? "").replace(/[\r\n]+/g, " "));
export const unesc = (v) => String(v ?? "").replace(/\\([FSTRE])\\/g, (_, c) => ({ F: "|", S: "^", T: "&", R: "~", E: "\\" }[c]));

// "MSH|^~\&|..." -> { segments:[{name, f:[...fields, 1-based like HL7]}] }
export function parse(raw) {
  const lines = String(raw).split(/\r\n|\r|\n/).filter((l) => l.trim());
  if (!lines.length || !lines[0].startsWith("MSH") || lines[0].length < 8) throw new Error("Not an HL7 message (no MSH segment)");
  const segments = lines.map((l) => {
    const name = l.slice(0, 3), parts = l.split("|");
    // MSH-1 is the "|" itself, so MSH fields line up with their HL7 numbers once it is put back
    return { name, f: name === "MSH" ? ["", "|", ...parts.slice(1)] : parts };
  });
  const seg = (n) => segments.find((s) => s.name === n);
  const all = (n) => segments.filter((s) => s.name === n);
  return { segments, seg, all };
}
// field n, component c (1-based) of a segment; "" when absent
export const get = (s, n, c = 1) => (s ? unesc(String(s.f[n] ?? "").split("~")[0].split("^")[c - 1] ?? "") : "");

export const ts = (d = new Date()) => new Date(d).toISOString().replace(/[-:T]/g, "").slice(0, 14);
export const day = (d) => (d ? new Date(d).toISOString().slice(0, 10).replace(/-/g, "") : "");
const sexCode = (g) => ({ male: "M", female: "F", other: "O" }[String(g || "").toLowerCase()] || "U");
const line = (...f) => f.join("|");
// PV1 with fields set by their HL7 number (the visit number is PV1-19, admit and discharge times PV1-44 and 45)
const pv1 = (at) => line("PV1", ...Array.from({ length: Math.max(1, ...Object.keys(at).map(Number)) }, (_, i) => (i === 0 ? 1 : at[i + 1] ?? "")));

export function msh({ type, control, facility, app = "HEALTHXP", toApp = "", toFacility = "" }) {
  return line("MSH", "^~\\&", app, esc(facility), toApp, esc(toFacility), ts(), "", type, control, "P", "2.5");
}
const pid = (p) => line("PID", 1, "", `${esc(p.umr_no)}^^^HXP^MR`, "", `${esc(p.last_name && p.last_name !== "-" ? p.last_name : "")}^${esc(p.first_name)}`, "", day(p.date_of_birth), sexCode(p.gender), "", "", "", "", p.phone ? `${esc(p.phone)}^PRN^PH` : "");

// kinds: A04 register, A01 admit, A03 discharge, O01 lab order. d = { facility, control, patient, admission?, order? }
export function build(kind, d) {
  const type = kind === "O01" ? "ORM^O01" : `ADT^${kind}`;
  const head = msh({ type, control: d.control, facility: d.facility, toFacility: d.toFacility });
  if (kind === "A04") return [head, line("EVN", "A04", ts()), pid(d.patient), line("PV1", 1, "O")].join(CR) + CR;
  if (kind === "A01" || kind === "A03") {
    const a = d.admission;
    return [head, line("EVN", kind, ts(kind === "A03" ? a.discharge_time : a.admission_time)), pid(d.patient),
      pv1({ 2: "I", 3: esc(a.bed || ""), 7: esc(a.doctor || ""), 19: esc(a.admission_number || a.admission_id), 44: ts(a.admission_time), ...(kind === "A03" ? { 45: ts(a.discharge_time) } : {}) })].join(CR) + CR;
  }
  if (kind === "O01") {
    const o = d.order;
    return [head, pid(d.patient), line("ORC", "NW", o.order_id, "", "", "", "", "", "", ts(o.created_at)),
      line("OBR", 1, o.order_id, "", `${esc(o.test_id ?? "")}^${esc(o.test_name)}^HXP`, o.priority && /urgent|stat|emergency/i.test(o.priority) ? "S" : "R", "", ts(o.created_at))].join(CR) + CR;
  }
  throw new Error(`Unknown message kind ${kind}`);
}

export function ack(inMsg, code, text) {
  const m = inMsg?.seg("MSH");
  const head = msh({ type: "ACK", control: `A${Date.now()}`, facility: get(m, 5), toApp: get(m, 3), toFacility: get(m, 4) });
  return [head, line("MSA", code, esc(get(m, 10)), esc(text || ""))].join(CR) + CR;
}
export const ackResult = (raw) => { const m = parse(raw).seg("MSA"); return { code: get(m, 1), text: get(m, 3) }; };

// ORU^R01 -> { umr, orderId, testName, results: [{ name, value, unit, range, flag }] }
export function readResult(msg) {
  const p = msg.seg("PID"), obr = msg.seg("OBR");
  if (!p || !obr) throw new Error("A lab result needs PID and OBR segments");
  const results = msg.all("OBX").filter((o) => get(o, 2) !== "ED" && get(o, 11) !== "X").map((o) => ({
    name: get(o, 3, 2) || get(o, 3, 1), value: get(o, 5), unit: get(o, 6), range: get(o, 7), flag: get(o, 8),
  })).filter((r) => r.name && r.value !== "");
  return { umr: get(p, 3, 1), orderId: get(obr, 2), testName: get(obr, 4, 2) || get(obr, 4, 1), results };
}
