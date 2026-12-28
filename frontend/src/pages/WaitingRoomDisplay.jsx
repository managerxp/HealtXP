import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../utils/api";

// Full-screen waiting-room TV. Open /waiting-room?h=<hospital id> on the TV's browser and press F11.
// Shows token numbers only (no names). Refreshes every 5 seconds; a new call plays a chime and is read out.
const say = (t) => { try { const u = new SpeechSynthesisUtterance(t); u.lang = "en-IN"; u.rate = 0.9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch {} };
const chime = (ctx) => { try { const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8); o.start(); o.stop(ctx.currentTime + 0.8); } catch {} };

export default function WaitingRoomDisplay() {
  const h = Number(useSearchParams()[0].get("h"));
  const [d, setD] = useState(null), [err, setErr] = useState(""), [sound, setSound] = useState(false), [now, setNow] = useState(new Date());
  const seen = useRef(null), ctx = useRef(null);

  useEffect(() => {
    if (!h) { setErr("Open this page with ?h=<hospital id> at the end of the address."); return; }
    let live = true;
    const load = () => api.get(`/public-waiting/${h}`).then((r) => {
      if (!live) return;
      setErr(""); setD(r.data);
      const keys = r.data.calling.map((c) => `${c.token}@${c.at}`);
      if (seen.current && keys.some((k) => !seen.current.includes(k)) && sound) {
        const c = r.data.calling[0]; chime(ctx.current); setTimeout(() => say(`Token ${c.token}, please go to ${c.to}`), 900);
      }
      seen.current = keys;
    }).catch(() => live && setErr("Cannot reach the server. Retrying…"));
    load(); const t = setInterval(load, 5000), c = setInterval(() => setNow(new Date()), 30000);
    return () => { live = false; clearInterval(t); clearInterval(c); };
  }, [h, sound]);

  const turnOnSound = () => { ctx.current = new (window.AudioContext || window.webkitAudioContext)(); setSound(true); say("Sound is on"); };
  const page = { minHeight: "100vh", background: "#0b2a3a", color: "#fff", fontFamily: "system-ui, sans-serif", padding: "3vh 3vw", boxSizing: "border-box" };
  return (
    <main style={page}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "3vh" }}>
        <h1 style={{ fontSize: "4vh", margin: 0 }}>{d?.hospital || "Waiting room"}</h1>
        <div style={{ fontSize: "3vh", opacity: 0.8 }}>
          {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
          {!sound && <button onClick={turnOnSound} style={{ marginLeft: 20, fontSize: "2vh", padding: "6px 14px" }}>Turn on sound</button>}
        </div>
      </header>
      {err && <p style={{ fontSize: "3vh", color: "#ffd27a" }}>{err}</p>}
      {d && <>
        <section aria-label="Now calling" style={{ marginBottom: "4vh" }}>
          <h2 style={{ fontSize: "3.5vh", margin: "0 0 1.5vh", opacity: 0.85 }}>Now calling</h2>
          {d.calling.length === 0 ? <p style={{ fontSize: "3vh", opacity: 0.6 }}>No one is being called right now.</p> : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(0, 1fr))", gap: "2vw" }}>
              {d.calling.map((c, i) => (
                <div key={`${c.token}${c.at}`} style={{ background: i === 0 ? "#1f9d63" : "#17465c", borderRadius: 16, padding: "3vh 2vw", textAlign: "center", minWidth: 0 }}>
                  <div style={{ fontSize: "12vh", fontWeight: 800, lineHeight: 1 }}>{c.token}</div>
                  <div style={{ fontSize: "3.5vh", marginTop: "1vh", overflowWrap: "anywhere" }}>{c.to}</div>
                </div>
              ))}
            </div>
          )}
        </section>
        <section aria-label="Waiting">
          <h2 style={{ fontSize: "3.5vh", margin: "0 0 1.5vh", opacity: 0.85 }}>Waiting</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(0, 1fr))", gap: "2vw" }}>
            {d.waiting.map((g) => (
              <div key={g.name} style={{ background: "#12384c", borderRadius: 12, padding: "2vh 1.5vw", minWidth: 0 }}>
                <div style={{ fontSize: "3vh", marginBottom: "1vh", overflowWrap: "anywhere" }}>{g.name} <span style={{ opacity: 0.6 }}>({g.count})</span>{g.waitMinutes > 0 && <span style={{ fontSize: "2.2vh", opacity: 0.7, marginLeft: "1vw" }}>about {g.waitMinutes} min wait</span>}</div>
                <div style={{ fontSize: "5vh", fontWeight: 700, display: "flex", flexWrap: "wrap", gap: "1vh 1.5vw" }}>
                  {g.tokens.map((t) => <span key={t}>{t}</span>)}{g.count > g.tokens.length && <span style={{ opacity: 0.6 }}>…</span>}
                </div>
              </div>
            ))}
            {d.waiting.length === 0 && <p style={{ fontSize: "3vh", opacity: 0.6 }}>No one is waiting.</p>}
          </div>
        </section>
      </>}
    </main>
  );
}
