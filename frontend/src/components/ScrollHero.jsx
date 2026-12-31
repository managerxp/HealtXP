// The home page's opening: as the visitor scrolls, the camera crosses the road to the hospital's door, rooms light up and morning comes.
// The frames are rendered by blender/make_campus.py: a wide set for screens and a tall set for phones.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./ScrollHero.css";

const files = import.meta.glob("../assets/hero/*.webp", { eager: true, query: "?url", import: "default" });
const set = (shape) => Object.keys(files).filter((k) => k.includes(`/${shape}-`)).sort().map((k) => files[k]);
const FRAMES = { wide: set("wide"), tall: set("tall") };
const tallScreen = () => window.innerWidth / window.innerHeight < 0.9;

export default function ScrollHero() {
  const box = useRef(null), canvas = useRef(null);
  const [shape, setShape] = useState(() => (tallScreen() ? "tall" : "wide"));
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [part, setPart] = useState(0); // which words are up: the start, the middle or the end

  useEffect(() => {
    const onResize = () => setShape(tallScreen() ? "tall" : "wide");
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const cv = canvas.current, ctx = cv.getContext("2d"), urls = FRAMES[shape], last = urls.length - 1;
    let at = 0, frame = 0;
    let gone = false;
    // every picture is kept as its small file; only the few around the current one are opened, ahead of time and off the
    // main thread, because opening a picture this large in the middle of a scroll makes it stutter
    const saved = urls.map(() => null), open = new Map();

    const progress = () => {
      const r = box.current.getBoundingClientRect(), travel = r.height - window.innerHeight;
      return travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
    };
    // fills the screen; on a screen squarer than the picture, keeps the hospital to the right of the words
    // one whole frame at a time: mixing two shows the lettering twice
    const paint = () => {
      const near = Math.round(at);
      for (const [i, img] of open) if (Math.abs(i - near) > 5) { img?.close(); open.delete(i); }
      for (let i = Math.max(0, near - 3); i <= Math.min(last, near + 3); i++) {
        if (!saved[i] || open.has(i)) continue;
        open.set(i, null);
        createImageBitmap(saved[i]).then((img) => { if (gone || !open.has(i)) img.close(); else { open.set(i, img); if (!frame) paint(); } }, () => open.delete(i));
      }
      const best = [...open.keys()].filter((i) => open.get(i)).sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
      if (best === undefined) return;
      const img = open.get(best), k = Math.max(cv.width / img.width, cv.height / img.height);
      ctx.drawImage(img, (cv.width - img.width * k) * (shape === "wide" ? 0.2 : 0.5), (cv.height - img.height * k) / 2, img.width * k, img.height * k);
    };
    const tick = () => {
      const goal = still ? 0 : progress() * last;
      at += (goal - at) * 0.18;
      if (Math.abs(goal - at) < 0.01) at = goal;
      paint();
      frame = at === goal ? 0 : requestAnimationFrame(tick);
    };
    const onScroll = () => {
      const p = still ? 0 : progress();
      setPart(p < 0.3 ? 0 : p < 0.68 ? 1 : 2);
      if (document.hidden) { at = p * last; paint(); } else if (!frame) frame = requestAnimationFrame(tick);
    };
    const size = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * ratio);
      cv.height = Math.round(cv.clientHeight * ratio);
      paint();
      onScroll();
    };
    // the picture on screen first, the rest once it is there; without motion that one is enough
    const load = (i) => fetch(urls[i]).then((r) => r.blob()).then((b) => { if (!gone) { saved[i] = b; if (Math.abs(i - at) <= 3) paint(); } }).catch(() => {});
    const first = Math.round(at);
    load(first).then(() => { if (!still && !gone) urls.forEach((_, i) => { if (i !== first) load(i); }); });
    size();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", size);
    return () => { gone = true; open.forEach((img) => img?.close()); cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", size); };
  }, [shape, still]);

  const words = (i) => ({ className: `sh-words${part === i ? " is-on" : ""}` });
  return (
    <section ref={box} className={`sh${still ? " sh--still" : ""}`} aria-label="HealthXP">
      <div className={`sh-pin${part === 2 ? " is-day" : ""}`}>
        <canvas ref={canvas} role="img" aria-label="A hospital with its diagnostics wing, pharmacy and emergency entrance, before dawn" />
        <div {...words(0)}>
          <h1>One patient record, from reception to discharge.</h1>
          <p>Hospital software for clinics and hospitals: outpatients, wards, lab, pharmacy and billing.</p>
          <div className="sh-buttons">
            <Link className="sh-main" to="/login?mode=signup">Start free trial</Link>
            <Link to="/contact">Talk to us</Link>
          </div>
        </div>
        {!still && <>
          <div {...words(1)}>
            <h2>Nothing is typed twice.</h2>
            <p>What reception enters, the nurse, doctor, lab and pharmacy already have.</p>
          </div>
          <div {...words(2)}>
            <h2>Each role sees only its own screens.</h2>
            <p>That goes for reception, nurses, doctors, lab and pharmacy.</p>
            <div className="sh-buttons"><Link className="sh-main" to="/pricing">See your price</Link></div>
          </div>
        </>}
      </div>
    </section>
  );
}
