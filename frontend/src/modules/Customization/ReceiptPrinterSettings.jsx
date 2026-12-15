// Receipt printer for this counter computer: silent printing through the print agent (ported from FlowXP).
import React, { useState } from "react";
import { useToast } from "@chakra-ui/react";
import { agentPrinters, getPrinterPrefs, pairAgent, setPrinterPrefs, testPrint } from "../../utils/printing";
import "./ReceiptPrinterSettings.css";

export default function ReceiptPrinterSettings() {
  const toast = useToast();
  const [prefs, setPrefs] = useState(getPrinterPrefs);
  const [printers, setPrinters] = useState([]);
  const [busy, setBusy] = useState("");
  const set = (patch) => setPrefs((p) => ({ ...p, ...patch }));
  const silent = prefs.printMode === "agent";

  const run = async (what, fn, ok) => {
    setBusy(what);
    try { await fn(); if (ok) toast({ title: ok, status: "success", duration: 3000 }); }
    catch (e) { toast({ title: e.message, status: "error", duration: 6000, isClosable: true }); }
    finally { setBusy(""); }
  };

  const connect = () => run("connect", async () => {
    const token = await pairAgent(prefs.agentUrl);
    const next = { ...prefs, agentToken: token };
    setPrefs(next);
    const list = await agentPrinters(next);
    setPrinters(list);
    if (!next.receiptTarget && list[0]) setPrefs({ ...next, receiptTarget: list[0].target });
  }, "Connected to the print agent");

  const save = () => { setPrinterPrefs(prefs); toast({ title: "Printer settings saved on this computer", status: "success", duration: 3000 }); };

  return (
    <section className="hx-printer" aria-labelledby="hx-printer-title">
      <div className="hx-printer-head">
        <h2 id="hx-printer-title">Receipt printer on this computer</h2>
        <p>Print bills straight to a thermal printer with no print window, and open the cash drawer when cash is taken. This setting is saved on this computer only.</p>
      </div>

      <div className="hx-printer-modes" role="radiogroup" aria-label="How to print">
        <label className={!silent ? "is-on" : ""}>
          <input type="radio" name="hx-print-mode" checked={!silent} onChange={() => set({ printMode: "browser" })} />
          <span><strong>Print window</strong>Use the browser's print window, as now.</span>
        </label>
        <label className={silent ? "is-on" : ""}>
          <input type="radio" name="hx-print-mode" checked={silent} onChange={() => set({ printMode: "agent" })} />
          <span><strong>Silent, through the print agent</strong>Needs the HealthXP print agent installed on this computer.</span>
        </label>
      </div>

      {silent && (
        <div className="hx-printer-grid">
          <label className="hx-printer-field">
            <span>Agent address</span>
            <input value={prefs.agentUrl} onChange={(e) => set({ agentUrl: e.target.value })} />
          </label>
          <div className="hx-printer-field">
            <span>Connection</span>
            <button type="button" className="hx-printer-btn" onClick={connect} disabled={busy === "connect"}>
              {busy === "connect" ? "Connecting..." : prefs.agentToken ? "Connect again" : "Connect to the print agent"}
            </button>
          </div>
          <label className="hx-printer-field">
            <span>Receipt printer</span>
            {printers.length ? (
              <select value={prefs.receiptTarget} onChange={(e) => set({ receiptTarget: e.target.value })}>
                {printers.map((p) => <option key={p.target} value={p.target}>{p.name}</option>)}
              </select>
            ) : (
              <input value={prefs.receiptTarget} placeholder="tcp://192.168.1.50:9100 or winprint://Printer%20Name" onChange={(e) => set({ receiptTarget: e.target.value })} />
            )}
          </label>
          <label className="hx-printer-field">
            <span>Paper width</span>
            <select value={prefs.paper} onChange={(e) => set({ paper: Number(e.target.value) })}>
              <option value={80}>80 mm</option>
              <option value={58}>58 mm</option>
            </select>
          </label>
          <label className="hx-printer-check">
            <input type="checkbox" checked={prefs.autoPrint} onChange={(e) => set({ autoPrint: e.target.checked })} />
            Print the receipt by itself after each payment
          </label>
          <label className="hx-printer-check">
            <input type="checkbox" checked={prefs.openDrawer} onChange={(e) => set({ openDrawer: e.target.checked })} />
            Open the cash drawer when a cash payment is taken
          </label>
        </div>
      )}

      <div className="hx-printer-actions">
        {silent && (
          <>
            <button type="button" className="hx-printer-btn" disabled={!!busy} onClick={() => run("test", () => testPrint(prefs), "Test page sent")}>Print a test page</button>
            {prefs.openDrawer && <button type="button" className="hx-printer-btn" disabled={!!busy} onClick={() => run("drawer", () => testPrint(prefs, { drawer: true }), "Drawer opened")}>Test the cash drawer</button>}
          </>
        )}
        <button type="button" className="hx-printer-btn is-primary" onClick={save}>Save</button>
      </div>
    </section>
  );
}
