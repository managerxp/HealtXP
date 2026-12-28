// Address suggestions for the sign-up form, from OpenStreetMap data through the free Photon service.
// Only the text being typed is sent, nothing about the clinic or its patients.
import express from "express";

const router = express.Router();
const cache = new Map(); // query -> { at, rows }
const hits = new Map(); // ip -> { at, n }

router.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 120);
  const cc = /^[A-Za-z]{2}$/.test(req.query.country || "") ? String(req.query.country).toUpperCase() : "";
  if (q.length < 3) return res.json([]);

  // 40 searches a minute per address is plenty for a form and keeps us a polite user of the free service
  const now = Date.now(), h = hits.get(req.ip);
  if (h && now - h.at < 60000) { if (++h.n > 40) return res.status(429).json({ message: "Too many searches, wait a minute." }); } else hits.set(req.ip, { at: now, n: 1 });

  const key = `${cc}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < 600000) return res.json(hit.rows);

  try {
    const r = await fetch(`https://photon.komoot.io/api/?limit=12&lang=en&q=${encodeURIComponent(q)}`, { headers: { "User-Agent": "HealthXP-signup" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return res.json([]);
    const rows = ((await r.json()).features || [])
      .map((f) => f.properties || {})
      .filter((p) => !cc || (p.countrycode || "").toUpperCase() === cc)
      .map((p) => {
        const street = [p.housenumber, p.street].filter(Boolean).join(" ");
        const line1 = [p.name && p.name !== p.street ? p.name : "", street || p.district].filter(Boolean).join(", ");
        const city = p.city || p.county || p.district || "";
        return { line1: line1 || p.name || "", city, state: p.state || "", postcode: p.postcode || "", label: [line1 || p.name, city, p.state].filter(Boolean).join(", ") };
      })
      .filter((x) => x.label)
      .slice(0, 6);
    if (cache.size > 500) cache.clear();
    cache.set(key, { at: now, rows });
    res.json(rows);
  } catch {
    res.json([]); // the lookup is a convenience: typing the address by hand always works
  }
});

export default router;
