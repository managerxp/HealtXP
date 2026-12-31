// The home page's opening: a cut-open hospital. As the visitor scrolls, the camera follows one patient from room to room.
// The frames are rendered by blender/make_inside.py: a wide set for screens and a tall set for phones.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./ScrollHero.css";

const files = import.meta.glob("../assets/hero/*.webp", { eager: true, query: "?url", import: "default" });
const set = (shape) => Object.keys(files).filter((k) => k.includes(`/${shape}-`)).sort().map((k) => files[k]);
const FRAMES = { wide: set("wide"), tall: set("tall") };
const tallScreen = () => window.innerWidth / window.innerHeight < 0.9;

// the rooms in the order the patient visits them: the same order as ROOMS in make_inside.py
const STOPS = [
  ["Reception", "Registered once, and given a token."],
  ["Doctor", "Case sheet, tests and prescription."],
  ["Lab", "From sample to checked report."],
  ["Pharmacy", "Medicines given from the prescription."],
  ["Ward", "Bed, rounds and discharge."],
  ["Billing", "One bill, from your price list."],
];
const LAST = STOPS.length + 1; // the whole hospital comes before the first room and again after the last

export default function ScrollHero() {
  const box = useRef(null), canvas = useRef(null);
  const [shape, setShape] = useState(() => (tallScreen() ? "tall" : "wide"));
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [part, setPart] = useState(0); // which words are up: 0 the start, 1 to 6 a room, 7 the end

  useEffect(() => {
    const onResize = () => setShape(tallScreen() ? "tall" : "wide");
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const cv = canvas.current, ctx = cv.getContext("2d"), urls = FRAMES[shape], last = urls.length - 1;
    let at = 0, frame = 0;
    const images = urls.map(() => new Image());

    const progress = () => {
      const r = box.current.getBoundingClientRect(), travel = r.height - window.innerHeight;
      return travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
    };
    // fills the screen; on a screen squarer than the picture, keeps the hospital to the right of the words
    const ready = (i) => Boolean(images[i]?.complete && images[i].naturalWidth);
    // one whole frame at a time: mixing two shows the lettering twice
    const paint = () => {
      let i = Math.round(at);
      while (i > 0 && !ready(i)) i--;
      if (!ready(i)) return;
      const img = images[i], k = Math.max(cv.width / img.width, cv.height / img.height);
      ctx.drawImage(img, (cv.width - img.width * k) * (shape === "wide" ? 0.65 : 0.5), (cv.height - img.height * k) / 2, img.width * k, img.height * k);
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
      setPart(Math.round(p * LAST));
      if (document.hidden) { at = p * last; paint(); } else if (!frame) frame = requestAnimationFrame(tick);
    };
    const size = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(cv.clientWidth * ratio);
      cv.height = Math.round(cv.clientHeight * ratio);
      paint();
      onScroll();
    };
    images.forEach((img, i) => { img.onload = () => { if (Math.abs(i - at) < 2) paint(); }; img.src = urls[i]; });
    size();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", size);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", size); };
  }, [shape, still]);

  const words = (i) => ({ className: `sh-words${part === i ? " is-on" : ""}` });
  return (
    <section ref={box} className={`sh${still ? " sh--still" : ""}`} aria-label="HealthXP">
      <div className="sh-pin">
        <canvas ref={canvas} role="img" aria-label="A hospital cut open to show reception, doctor, lab, pharmacy, ward and billing" />
        <div {...words(0)}>
          <h1>OPD, wards, lab, pharmacy and billing in one place.</h1>
          <p>One patient, every desk.</p>
          <div className="sh-buttons">
            <Link className="sh-main" to="/login?mode=signup">Start free trial</Link>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
        {!still && <>
          {STOPS.map(([room, line], i) => (
            <div key={room} {...words(i + 1)}>
              <h2>{room}</h2>
              <p>{line}</p>
            </div>
          ))}
          <div {...words(LAST)}>
            <h2>Each role sees only its own screens.</h2>
            <div className="sh-buttons"><Link className="sh-main" to="/pricing">See your price</Link></div>
          </div>
          <ol className={`sh-steps${part > 0 && part < LAST ? " is-on" : ""}`} aria-hidden="true">
            {STOPS.map(([room], i) => <li key={room} className={part === i + 1 ? "is-here" : ""}>{room}</li>)}
          </ol>
        </>}
      </div>
    </section>
  );
}
