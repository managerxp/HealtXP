// The website's "Contact us" form: emails the enquiry to ManagerXP. No login, so it is checked and limited.
import express from "express";
import { sendEmail } from "../services/mailerService.js";

// customers go to support, everyone else to the sales inbox; CONTACT_EMAIL in .env overrides both
const inbox = (topic) => process.env.CONTACT_EMAIL?.trim() || (topic === "support" ? "support@managerxp.com" : "hello@managerxp.com");
const TOPICS = { "white-label": "White label", pricing: "Pricing and plans", demo: "A demo", support: "Help with my account", other: "Something else" };
// what is asked, in the order it appears in the email: [field, label, longest allowed]
const FIELDS = [
  ["name", "Name", 100], ["phone", "Phone", 30], ["email", "Email", 150],
  ["hospital", "Hospital or clinic", 150], ["type", "Type", 30], ["whitelabel", "Wants white label", 20], ["doctors", "Doctors", 20], ["branches", "Branches", 20],
  ["city", "City", 80], ["country", "Country", 80], ["server", "Where it should run", 80], ["message", "Message", 2000],
];

const router = express.Router();
const sent = new Map(); // address -> times of its recent messages
const tooMany = (ip, now = Date.now()) => {
  const recent = (sent.get(ip) || []).filter((t) => now - t < 10 * 60000);
  sent.set(ip, [...recent, now]);
  if (sent.size > 5000) sent.clear();
  return recent.length >= 5;
};

router.post("/", async (req, res) => {
  const body = req.body || {};
  const no = (message, status = 400) => res.status(status).json({ success: false, message });
  // a box people never see: only form-filling programs write in it
  if (body.website) return res.json({ success: true });
  const value = {};
  for (const [key, label, max] of FIELDS) {
    const text = String(body[key] ?? "").trim();
    if (text.length > max) return no(`${label} is too long.`);
    value[key] = key === "message" ? text : text.replace(/\s+/g, " ");
  }
  const topic = TOPICS[body.topic];
  if (!topic) return no("Choose what you need help with.");
  if (!value.name) return no("Tell us your name.");
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(value.email)) return no("Check your email address.");
  if (value.phone.replace(/\D/g, "").length < 7) return no("Check your phone number.");
  if (tooMany(req.ip)) return no("Too many messages. Please try again in a few minutes.", 429);

  const lines = [["Asking about", topic], ...FIELDS.map(([key, label]) => [label, value[key]])].filter(([, v]) => v);
  const result = await sendEmail({
    to: inbox(body.topic), replyTo: value.email,
    subject: `HealthXP enquiry: ${topic} from ${value.name}`,
    text: lines.map(([label, v]) => `${label}: ${v}`).join("\n"),
  });
  if (!result.sent) return no(`Your message could not be sent. Please email ${inbox(body.topic)}.`, 502);
  res.json({ success: true });
});

export default router;
