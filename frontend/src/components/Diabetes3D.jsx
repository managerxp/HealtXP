// What high blood sugar harms, on our own see-through body (blender/make_body.py).
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/body.glb?url";
import { glass, pbr, still, useStage } from "./stage3d";
import { SUGAR } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

// [the organs that light up, where the camera looks: height, distance]
const VIEW = {
  sugar: [["pancreas", "vessels", "heart"], 0, 20], eyes: [["eyes"], 4.35, 6], heart: [["heart", "vessels"], 1.9, 9], brain: [["brain"], 4.45, 7],
  kidneys: [["kidneyL", "kidneyR"], 0.5, 8], feet: [["nerves", "feet"], -3.4, 12],
};
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (points) => new THREE.CatmullRomCurve3(points.map((p) => v(...p)));

function build(world, camera, controls, host) {
  const parts = {};
  const part = (name, mesh) => { (parts[name] ||= []).push(mesh); world.add(mesh); return mesh; };
  const ball = (r, x, y, z, material) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), material); m.position.set(x, y, z); return m; };
  const soft = (color) => pbr({ color, transparent: true });
  for (const s of [-1, 1]) {
    part("eyes", ball(0.11, s * 0.22, 4.38, 0.55, soft("#e9f4f7")));
    part("eyes", ball(0.05, s * 0.22, 4.38, 0.66, soft("#2b5d6e")));
    // the long nerves to the feet
    part("nerves", new THREE.Mesh(new THREE.TubeGeometry(curve([[s * 0.12, -0.4, -0.15], [s * 0.6, -1.2, 0.1], [s * 0.72, -2.7, 0.12], [s * 0.78, -4.5, 0.05], [s * 0.82, -4.95, 0.45]]), 60, 0.028, 8), soft("#f4d35e")));
    part("feet", ball(0.24, s * 0.77, -4.93, 0.3, soft("#e59a6a"))).scale.set(0.9, 0.7, 1.7);
  }
  part("brain", ball(0.4, 0, 4.55, -0.05, soft("#d9a0a8"))).scale.set(1, 0.8, 1.1);
  // sugar in the blood: white grains running along the main vessels
  const routes = [curve([[0.14, 2.35, 0], [0.05, 1.4, -0.15], [0, -0.25, -0.1], [-0.5, -0.9, 0.08], [-0.66, -2.6, 0.06], [-0.72, -4.6, 0.04]]), curve([[0.14, 2.35, 0], [0.05, 1.4, -0.15], [0, -0.25, -0.1], [0.5, -0.9, 0.08], [0.66, -2.6, 0.06], [0.72, -4.6, 0.04]]),
    curve([[0, 2.55, 0.05], [-0.7, 2.78, 0.05], [-1.38, 2.5, 0.05], [-1.66, 1.35, 0.08], [-2.02, -0.4, 0.16]]), curve([[0, 2.55, 0.05], [0.7, 2.78, 0.05], [1.38, 2.5, 0.05], [1.66, 1.35, 0.08], [2.02, -0.4, 0.16]])];
  const sugar = pbr({ color: "#ffffff", emissive: "#ffe9a8", emissiveIntensity: 0.9 });
  const grains = Array.from({ length: 70 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), sugar); world.add(m); return { m, route: routes[i % 4], at: (i / 70) * 4 % 1 }; });

  let topic = "sugar", pulse = null;
  const light = () => {
    pulse?.kill();
    const [names, y, far] = VIEW[topic], duration = still() ? 0 : 1.3, hot = [];
    for (const [name, list] of Object.entries(parts)) {
      const on = names.includes(name);
      for (const m of list) {
        gsap.to(m.material, { opacity: on ? 1 : 0.1, duration, overwrite: "auto" });
        m.material.depthWrite = on;
        m.material.emissive.set(on && name !== "vessels" ? "#ff9d0a" : "#000000"); m.material.emissiveIntensity = on ? 0.3 : 0; // vessels stay red
        if (on) hot.push(m.material);
      }
    }
    if (!still() && hot.length) pulse = gsap.to(hot, { emissiveIntensity: 0.75, duration: 0.9, yoyo: true, repeat: -1, ease: "sine.inOut" });
    gsap.to(controls.target, { x: 0, y, z: 0, duration, ease: "power3.inOut", overwrite: true });
    gsap.to(camera.position, { x: 0, y: y + 0.2, z: far, duration, ease: "power3.inOut", overwrite: true });
  };

  new GLTFLoader().load(modelUrl, (file) => {
    const found = [];
    file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) {
      if (o.name === "body") { const m = new THREE.Mesh(o.geometry, glass()); m.renderOrder = 2; world.add(m); }
      else if (["pancreas", "heart", "vessels", "kidneyL", "kidneyR", "liver", "stomach"].includes(o.name)) part(o.name, new THREE.Mesh(o.geometry, soft({ pancreas: "#e0b15e", heart: "#c0392b", vessels: "#b3322c", liver: "#8e3b2e", stomach: "#d98880" }[o.name] || "#a8453a")));
    }
    light();
  });

  const NAMED = { sugar: [["Heart", 1, 0.3, 1.9], ["Pancreas", 1, 0.2, 0.68], ["Sugar in the blood", -1, -1.5, 1.9]], eyes: [["Eyes", 1, 0.22, 4.38]], heart: [["Heart", 1, 0.3, 1.9], ["Blood vessels", -1, -0.66, -2]],
    brain: [["Brain", 1, 0.2, 4.6]], kidneys: [["Kidneys", 1, 0.66, 0.55]], feet: [["Nerves", -1, -0.72, -2.7], ["Feet", 1, 0.8, -4.9]] };
  const tags = labels(host, camera, () => NAMED[topic].map(([text, side, x, y]) => ({ text, side, at: v(x, y, 0.3), hot: topic !== "sugar" })));
  return {
    set(name) { topic = name; light(); },
    frame(t) {
      tags.update();
      for (const g of grains) { g.m.visible = topic === "sugar"; const s = still() ? g.at : (g.at + t * 0.09) % 1; g.m.position.copy(g.route.getPointAt(s)); g.m.position.z += 0.08; g.m.rotation.set(s * 9, s * 13, 0); }
    },
    stop() { pulse?.kill(); gsap.killTweensOf([camera.position, controls.target]); tags.remove(); },
  };
}

export default function Diabetes3D() {
  const [topic, setTopic] = useState("sugar");
  const { host, failed } = useStage(build, topic, { distance: 21 });
  return (
    <div>
      {failed ? <p>The 3D picture cannot be shown on this device.</p> : <div className="ex-stage" ref={host} role="img" aria-label={`3D body showing: ${SUGAR[topic][0]}`} />}
      <div className="ex-chips">{Object.entries(SUGAR).map(([k, [title]]) => <button type="button" key={k} aria-pressed={k === topic} onClick={() => setTopic(k)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{SUGAR[topic][0]}</strong><p>{SUGAR[topic][1]}</p></div>
      <p className="ex-note">A drawing to explain what diabetes can do, not this patient's condition. Good control of sugar and blood pressure lowers these risks.</p>
    </div>
  );
}
