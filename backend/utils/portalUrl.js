// The web address patients are sent to, and the patient sign-in link ending in the hospital's name.
const clean = (url) => String(url || "").trim().replace(/\/+$/, "");

// Testing on this computer gives a local link; otherwise PORTAL_URL (the real public address).
export const portalBase = (req) => {
  const origin = req.get("origin") || "";
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return clean(process.env.PORTAL_URL || origin || `${req.protocol}://${req.get("host")}`);
};

// h is what opens the hospital; the name is only there so people can read whose link it is
export const patientLink = (base, id, name) => {
  const slug = String(name || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return `${clean(base)}/patient-login?h=${id}${slug ? `&name=${encodeURIComponent(slug)}` : ""}`;
};
