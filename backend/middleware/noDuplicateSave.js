// A retried or double-clicked save must not create a second record: an identical POST from the
// same sign-in within a few seconds gets the first answer back.
// ponytail: in memory, so it covers one server process; use a database key if you run several.
import { createHash } from "node:crypto";

// appointments are left out: the server already refuses a second booking of the same slot
const SAVES = /^\/api\/(patients|billing|new-billing|payments|checkins|OPD-visits|opd-visits|emergency-triage|emergency-patient)\b/i;

export function noDuplicateSave({ windowMs = 5000 } = {}) {
  const seen = new Map();
  return (req, res, next) => {
    if (req.method !== "POST" || !SAVES.test(req.originalUrl) || !req.body || !Object.keys(req.body).length) return next();
    const key = createHash("sha256")
      .update([req.headers.authorization || req.ip, req.originalUrl, JSON.stringify(req.body)].join("\n"))
      .digest("hex");
    const earlier = seen.get(key);
    if (earlier) {
      if (!earlier.body) return res.status(409).json({ success: false, message: "This is already being saved. Please wait." });
      return res.status(earlier.status).json(earlier.body);
    }
    const entry = {};
    seen.set(key, entry);
    const forget = () => setTimeout(() => seen.delete(key), windowMs).unref?.();
    const json = res.json.bind(res);
    res.json = (body) => {
      // only a successful save is remembered; a failed one may be tried again at once
      if (res.statusCode < 300) { entry.status = res.statusCode; entry.body = body; forget(); }
      else seen.delete(key);
      return json(body);
    };
    res.on("close", () => { if (!entry.body) seen.delete(key); });
    next();
  };
}
