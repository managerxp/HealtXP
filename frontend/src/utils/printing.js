/*
 * Silent receipt printing through the print agent on this counter computer (ported from FlowXP;
 * see print-agent/README.md). Settings are per computer, kept in this browser: the pharmacy counter
 * and the billing desk can have different printers. When silent printing is off, nothing here runs
 * and the usual browser print stays as it was.
 */
import { api } from "./api";

const KEY = "healthxp.printer";
const DEFAULTS = { printMode: "browser", agentUrl: "http://127.0.0.1:9101", agentToken: "", receiptTarget: "", paper: 80, openDrawer: false, autoPrint: false };

export const getPrinterPrefs = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...DEFAULTS }; }
};
export const setPrinterPrefs = (prefs) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...getPrinterPrefs(), ...prefs })); } catch { /* private mode: not remembered */ }
};

export const silentPrinting = (p = getPrinterPrefs()) => p.printMode === "agent" && Boolean(p.agentToken) && Boolean(p.receiptTarget);

/** Ask the agent for its token. It only gives it to the HealthXP address it was installed for. */
export const pairAgent = async (agentUrl = getPrinterPrefs().agentUrl) => {
  let response;
  try { response = await fetch(`${agentUrl.replace(/\/$/, "")}/pair`); } catch { throw new Error("Cannot reach the print agent on this computer. Is it installed and running?"); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.token) throw new Error(data.error || "The print agent did not give a token");
  return data.token;
};

const agent = async (path, { method = "GET", body, prefs = getPrinterPrefs() } = {}) => {
  const call = (token) => fetch(`${prefs.agentUrl.replace(/\/$/, "")}${path}`, {
    method, headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
  });
  let response;
  try { response = await call(prefs.agentToken); } catch { throw new Error("Cannot reach the print agent on this computer. Is it running?"); }
  if (response.status === 401) {   // the agent was reinstalled with a new token: pair again once
    try { const token = await pairAgent(prefs.agentUrl); setPrinterPrefs({ agentToken: token }); response = await call(token); } catch { /* keep the 401 */ }
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The print agent refused the job");
  return data;
};

/** Printers installed on this computer (USB or paired Bluetooth), each with the address to use. */
export const agentPrinters = (prefs) => agent("/printers", { prefs }).then((d) => d.printers || []);

const job = async (path, prefs) => (await api.get(path, { params: { paper: prefs.paper } })).data.data.data;
const send = (data, prefs) => agent("/print", { method: "POST", body: { target: prefs.receiptTarget, data }, prefs });

/** Print a bill's receipt silently. Returns true when printed, false when silent printing is off. Throws on failure. */
export const printReceipt = async (invoiceId, { cash = false } = {}) => {
  const prefs = getPrinterPrefs();
  if (!silentPrinting(prefs) || !invoiceId) return false;
  await send(await job(`/print/invoice/${invoiceId}${cash && prefs.openDrawer ? "?drawer=1" : ""}`, prefs), prefs);
  return true;
};

/** After a payment: print by itself when this counter has a printer and auto-print is on. `payments` decides the cash drawer. */
export const autoPrintReceipt = async (invoiceId, payments = []) => {
  const prefs = getPrinterPrefs();
  if (!prefs.autoPrint) return false;
  const cash = payments.some((p) => String(p.mode || p.payment_mode || "").toLowerCase() === "cash");
  return printReceipt(invoiceId, { cash });
};

/** For the settings screen: a test page (or the drawer) with the unsaved settings. */
export const testPrint = async (prefs, { drawer = false } = {}) => {
  await agent("/status", { prefs });
  if (!prefs.receiptTarget) throw new Error("Choose the receipt printer first.");
  await send(await job(`/print/test${drawer ? "?drawer=1" : ""}`, prefs), prefs);
};

/** After an IPD admission deposit: print the deposit receipt by itself, as for bills. */
export const autoPrintDeposit = async (admissionId, payments = []) => {
  const prefs = getPrinterPrefs();
  if (!prefs.autoPrint || !silentPrinting(prefs) || !admissionId) return false;
  const cash = payments.some((p) => String(p.mode || p.payment_mode || "").toLowerCase() === "cash");
  await send(await job(`/print/advance/${admissionId}${cash && prefs.openDrawer ? "?drawer=1" : ""}`, prefs), prefs);
  return true;
};
