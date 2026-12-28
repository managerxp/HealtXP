// Last line of defence for every JSON answer: password hashes and two-step secrets never leave the server,
// whichever query selected them.
export const safeJson = (key, value) =>
  key === "totp_secret" || key === "totp_recovery" || (typeof value === "string" && /^\$2[aby]\$\d\d\$/.test(value)) ? undefined : value;
