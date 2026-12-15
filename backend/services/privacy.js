// DPDP Act helpers: the notice people agreed to, and where to send complaints.
export const NOTICE_VERSION = "2026-12";

export const privacyInfo = () => ({
  version: NOTICE_VERSION,
  grievance_name: process.env.GRIEVANCE_NAME || null,
  grievance_email: process.env.GRIEVANCE_EMAIL || null,
});

export const PURPOSES = ["care_and_records", "whatsapp_updates"];
