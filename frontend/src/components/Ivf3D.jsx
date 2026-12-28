// The IVF journey, from growing the eggs to the pregnancy test. Womb and ovaries: HuBMAP, blender/make_real_parts.py.
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/womb.glb?url";
import { pbr, still, useStage } from "./stage3d";
import { IVF } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const ball = (r, material, parent, at) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), material); if (at) m.position.copy(at); parent.add(m); return m; };
const clamp = (x) => Math.min(1, Math.max(0, x));
// eight little cells packed together
const CELLS = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]].map((p) => v(...p).multiplyScalar(0.62));

function build(world, camera, controls, host) {
  const body = new THREE.Group(), lab = new THREE.Group(); world.add(body, lab);
  const cell = pbr({ color: "#f3c9a8", roughness: 0.25, transparent: true, opacity: 0.92 });
  const shell = pbr({ color: "#cfeeff", transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false });
  // the sacs on each ovary, and the eggs inside them
  const sacs = [], eggs = [];
  for (const s of [-1, 1]) for (const [x, y] of [[-0.3, 0.25], [0.15, 0.38], [0.42, 0], [-0.05, -0.05], [-0.4, -0.18], [0.2, -0.3]]) {
    const at = v(s * (2.4 + x * 0.55), 0.68 + y * 1.1, 0.34);
    sacs.push(ball(0.17, pbr({ color: "#aee2ff", transparent: true, opacity: 0.6, roughness: 0.1 }), body, at));
    eggs.push({ m: ball(0.055, pbr({ color: "#ffd27a", emissive: "#8a5a00" }), body, at.clone().add(v(0, 0, 0.14))), home: at.clone().add(v(0, 0, 0.14)), s });
  }
  const tool = (length, r, color) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length, 12), pbr({ color, metalness: 0.9, roughness: 0.2 })); m.position.y = -length / 2; g.add(m); body.add(g); return g; };
  const needle = tool(5, 0.035, "#e4e9ee"), catheter = tool(4, 0.06, "#7fe3ff");
  needle.rotation.z = -0.82; // from below, up and out to the ovary
  const settled = ball(0.16, pbr({ color: "#ffb74d", emissive: "#ff8a00", emissiveIntensity: 0.5 }), body, v(0, -0.05, 0.95));
  settled.renderOrder = 3;

  // in the lab: one egg, the sperm, then the dividing embryo
  const egg = ball(1.25, cell, lab), coat = ball(1.55, shell, lab);
  const tailMat = pbr({ color: "#dff6ff" });
  const sperm = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.Group(); lab.add(g);
    ball(0.13, tailMat, g).scale.set(1.5, 1, 1);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => v(-0.15 - k * 0.1, Math.sin(k * 1.4) * 0.07, 0))), 40, 0.02, 6), tailMat));
    return { g, angle: (i / 7) * Math.PI * 2 + 0.4 };
  });
  const cells = CELLS.map((p) => ball(0.62, cell, lab, p));
  const inner = Array.from({ length: 11 }, (_, i) => ball(0.27, pbr({ color: "#e8a27c" }), lab, v(-0.75 + Math.sin(i * 2.4) * 0.3, -0.35 + Math.cos(i * 1.7) * 0.34, Math.sin(i * 3.1) * 0.3)));
  const outer = Array.from({ length: 70 }, (_, i) => { const y = 1 - (i / 69) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399; const m = ball(0.33, cell, lab, v(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(1.35)); m.scale.setScalar(0.95); return m; }).filter((m) => { if (m.position.z > 0.55) { m.visible = false; lab.remove(m); return false; } return true; });

  let step = 0, since = 0, began = null;
  const look = (y, far) => {
    const duration = still() ? 0 : 1.2;
    gsap.to(controls.target, { x: 0, y, z: 0, duration, ease: "power3.inOut", overwrite: true });
    gsap.to(camera.position, { x: 0, y: y + 0.3, z: far, duration, ease: "power3.inOut", overwrite: true });
  };

  new GLTFLoader().load(modelUrl, (file) => {
    const found = [];
    file.scene.traverse((o) => o.isMesh && found.push(o));
    const look3 = { womb: ["#e0808a", 0.42], tubes: ["#d97b86", 0.95], ovaries: ["#e8b9a0", 0.95] };
    for (const o of found) {
      const [color, opacity] = look3[o.name];
      const m = new THREE.Mesh(o.geometry, pbr({ color, transparent: true, opacity, depthWrite: opacity > 0.5 })); m.renderOrder = o.name === "womb" ? 2 : 0; body.add(m);
    }
  });

  const tag = (text, side, x, y, z = 0.5) => ({ text, side, at: v(x, y, z) });
  const tags = labels(host, camera, () => {
    if (step === 2) return [tag("Egg", -1, -0.6, 0.6, 1), tag("Sperm", 1, 2, 1.2)];
    if (step === 3) { const day = still() ? 5 : [1, 3, 5][Math.floor(since / 3) % 3]; return [tag(day === 1 ? "Day 1: one cell" : day === 3 ? "Day 3: eight cells" : "Day 5: blastocyst", 1, 0.8, 0.8, 0.8)]; }
    return [tag("Womb", -1, -0.5, -0.7), tag("Fallopian tube", -1, -1.5, 0.12, 0.1), tag("Ovary", 1, 2.5, 0.35), ...(step === 0 ? [tag("Egg sacs", 1, 2.45, 1)] : []), ...(step === 1 ? [tag("Needle", 1, 1.2, -1)] : []),
      ...(step >= 4 && settled.visible ? [{ ...tag("Embryo", 1, settled.position.x, settled.position.y, settled.position.z), hot: true }] : [])];
  });
  return {
    set(n) { step = n; began = null; look(0, n === 2 || n === 3 ? 11 : 9.5); },
    frame(t) {
      began ??= t;
      since = still() ? 30 : t - began;
      const inLab = step === 2 || step === 3;
      body.visible = !inLab; lab.visible = inLab;
      // body steps
      const grow = step === 0 ? clamp((since % 7) / 4) : 1;
      sacs.forEach((s, i) => { s.visible = step < 2; s.scale.setScalar(step === 0 ? 0.35 + grow * (0.75 + (i % 3) * 0.14) : 1); });
      const take = step === 1 ? (since % 8) / 8 : 0;
      needle.visible = step === 1;
      needle.position.set(2.32, 0.55, 0.45).add(v(-0.73, -0.68, 0).multiplyScalar((1 - clamp(since / 1.2)) * 2));
      eggs.forEach((e, i) => {
        e.m.visible = step < 2;
        const q = e.s > 0 ? clamp(take * 3 - i * 0.12) : 0; // the right side is being collected
        e.m.position.copy(e.home);
        if (q > 0) { e.m.position.lerp(needle.position, clamp(q * 2)); if (q > 0.5) e.m.position.add(v(-0.73, -0.68, 0).multiplyScalar((q - 0.5) * 7)); e.m.visible = q < 0.99; }
      });
      const put = clamp((since % 9) / 3);
      catheter.visible = step === 4 && since % 9 < 5;
      catheter.position.set(0, -2.6 + put * 2.45 - clamp(((since % 9) - 3.6) / 1.4) * 3, 0.9);
      settled.visible = step === 5 || (step === 4 && put >= 1);
      settled.position.set(step === 5 ? 0.35 : 0, -0.05, step === 5 ? 0.85 : 0.95);
      settled.scale.setScalar(step === 5 ? 1 + (still() ? 0 : Math.sin(t * 3) * 0.18) : 1);
      // lab steps: the day cycles 1, 3, 5
      const day = step === 3 ? (still() ? 5 : [1, 3, 5][Math.floor(since / 3) % 3]) : 1;
      egg.visible = day === 1; coat.visible = step === 2 || day < 5;
      cells.forEach((c) => { c.visible = step === 3 && day === 3; });
      inner.forEach((c) => { c.visible = day === 5; }); outer.forEach((c) => { c.visible = day === 5; });
      const swim = since % 7;
      sperm.forEach(({ g, angle }, i) => {
        g.visible = step === 2 && !(i === 0 && swim > 3.4);
        const far = i === 0 ? 4 - clamp(swim / 3.4) * 3 : Math.max(1.75, 4 - swim * 0.55) + (i % 3) * 0.12;
        g.position.set(Math.cos(angle) * far, Math.sin(angle) * far + Math.sin(t * 11 + i) * 0.05, 0.3);
        g.rotation.z = angle + Math.PI + Math.sin(t * 9 + i) * 0.12; // head towards the egg
      });
      egg.material.emissive.set(step === 2 && swim > 3.4 ? "#7a4a10" : "#000000");
      lab.rotation.y = still() ? 0 : Math.sin(t * 0.4) * 0.3;
      tags.update();
    },
    stop() { gsap.killTweensOf([camera.position, controls.target]); tags.remove(); },
  };
}

export default function Ivf3D({ start = 0 }) {
  const [step, setStep] = useState(start);
  const { host, failed } = useStage(build, step, { distance: 12 });
  return (
    <div>
      {failed ? <p>The 3D picture cannot be shown on this device.</p> : <div className="ex-stage" ref={host} role="img" aria-label={`3D picture: ${IVF[step][0]}`} />}
      <div className="ex-chips">{IVF.map(([title], i) => <button type="button" key={title} aria-pressed={i === step} onClick={() => setStep(i)}>{i + 1}. {title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{IVF[step][0]}</strong><p>{IVF[step][1]}</p></div>
      <p className="ex-note">A drawing to explain, not to scale. The exact plan differs from person to person. Anatomy: HuBMAP Human Reference Atlas (CC BY 4.0), simplified.</p>
    </div>
  );
}
