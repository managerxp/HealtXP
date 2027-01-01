// The hospital at dusk. One window lights for each doctor, and the water below reflects what is lit.
// The pictures are rendered by blender/make_tower.py.
import React, { useEffect, useRef } from "react";
import darkUrl from "../assets/tower/dark.jpg";
import litUrl from "../assets/tower/lit.jpg";
import scene from "../assets/tower/windows.json";

const W = scene.width, WATER = 1035, H = WATER + 360; // where the quay ends and the water begins
const COUNT = scene.windows.length;
// which light comes on when: spread over the whole building, always in the same order
const TURN = Array.from({ length: COUNT }, (_, i) => (i * 37 + 11) % COUNT);

const load = (src) => new Promise((done) => { const img = new Image(); img.onload = () => done(img); img.src = src; });

export default function Tower({ lit, className, label }) {
  const ref = useRef(null), target = useRef(lit), redraw = useRef(() => {});
  target.current = lit;

  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext("2d");
    const top = Object.assign(document.createElement("canvas"), { width: W, height: WATER }), tx = top.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alpha = new Array(COUNT + 1).fill(0); // the last one is the rooftop sign
    let dark, bright, frame = 0, last = 0, visible = true, gone = false;

    const patch = ([x, y, w, h], a, glow) => {
      if (!a) return;
      const r = [x * W, y * scene.height, w * W, h * scene.height];
      tx.globalAlpha = a;
      tx.drawImage(bright, ...r, ...r);
      const cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, reach = r[2] * 1.25;
      const light = tx.createRadialGradient(cx, cy, 0, cx, cy, reach);
      light.addColorStop(0, `rgba(${glow}, 0.2)`);
      light.addColorStop(1, `rgba(${glow}, 0)`);
      tx.globalCompositeOperation = "lighter";
      tx.fillStyle = light;
      tx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
      tx.globalCompositeOperation = "source-over";
      tx.globalAlpha = 1;
    };

    // moves every window towards on or off; true if something changed
    const step = (by) => {
      let changed = false;
      for (let i = 0; i <= COUNT; i++) {
        const want = i === COUNT ? Number(target.current >= 10) : Number(TURN[i] < target.current);
        if (alpha[i] === want) continue;
        alpha[i] = want > alpha[i] ? Math.min(want, alpha[i] + by) : Math.max(want, alpha[i] - by);
        changed = true;
      }
      return changed;
    };
    const paintTop = () => {
      tx.drawImage(dark, 0, 0, W, WATER, 0, 0, W, WATER);
      scene.windows.forEach((w, i) => patch(w, alpha[i], "255, 188, 90"));
      patch(scene.sign, alpha[COUNT], "130, 255, 160");
    };
    const paint = (time) => {
      ctx.drawImage(top, 0, 0);
      ctx.fillStyle = "#101526";
      ctx.fillRect(0, WATER, W, H - WATER);
      // the reflection: the picture upside down in thin strips that sway
      for (let y = 0; y < H - WATER; y += 3) {
        const sway = Math.sin(y * 0.21 + time / 620) * (1 + y * 0.022) + Math.sin(y * 0.063 - time / 900) * 2;
        ctx.drawImage(top, 0, WATER - 40 - y * 1.6, W, 5, sway, WATER + y, W, 3);
      }
      const depth = ctx.createLinearGradient(0, WATER, 0, H);
      depth.addColorStop(0, "rgba(10, 14, 30, 0.35)");
      depth.addColorStop(1, "rgba(10, 14, 30, 0.9)");
      ctx.fillStyle = depth;
      ctx.fillRect(0, WATER, W, H - WATER);
    };

    const tick = (time) => {
      frame = requestAnimationFrame(tick);
      if (time - last < 45) return; // about 20 pictures a second is plenty for water
      const changed = step(Math.min(1, (time - last) / 350));
      last = time;
      if (changed) paintTop();
      paint(time);
    };

    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible && dark && !still) frame = requestAnimationFrame(tick);
    });

    const fetchPictures = () => Promise.all([load(darkUrl), load(litUrl)]).then(([a, b]) => {
      if (gone) return;
      dark = a; bright = b;
      // without movement (asked for, or a tab in the background) show the result at once
      redraw.current = () => { if (still || document.hidden) { step(1); paintTop(); paint(0); } };
      paintTop();
      paint(0);
      redraw.current();
      watch.observe(canvas);
    });
    // far down the home page: the pictures are fetched only when the visitor comes near
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); fetchPictures(); } }, { rootMargin: "800px" });
    near.observe(canvas);
    return () => { gone = true; near.disconnect(); cancelAnimationFrame(frame); watch.disconnect(); redraw.current = () => {}; };
  }, []);

  useEffect(() => { redraw.current(); }, [lit]);

  return <canvas ref={ref} className={className} width={W} height={H} role="img" aria-label={label} />;
}
