// What high blood sugar harms, on the see-through body (blender/make_real_body.py).
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import femaleUrl from "../assets/models/body-female.glb?url";
import maleUrl from "../assets/models/body-male.glb?url";
import { glass, pbr, still, useStage } from "./stage3d";
import { SUGAR } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

// where things are on each body. The nerves and the arm and leg vessels are drawn to fit its outline; x is mirrored for the other side.
const BODY = {
  female: { url: femaleUrl, whole: [-0.6, 22], eye: 3.85, feet: [0.85, -5.5, 0.35],
    nerve: [[0.12, -0.3, -0.1], [0.55, -1.2, 0.05], [0.62, -2.8, 0.05], [0.77, -4.5, -0.15], [0.83, -5.3, -0.1], [0.86, -5.5, 0.45]],
    leg: [[0.3, -0.7, 0.05], [0.55, -1.5, 0.05], [0.63, -3, 0.05], [0.77, -4.6, -0.12], [0.83, -5.35, -0.05]],
    arm: [[0, 2.35, 0.05], [0.7, 2.6, 0], [1.25, 2.25, 0], [1.65, 1, 0.05], [2.35, -0.5, 0.25]] },
  male: { url: maleUrl, whole: [-0.95, 24], eye: 4.0, feet: [1.18, -6.1, 0.2],
    nerve: [[0.12, -0.3, -0.1], [0.65, -1.2, 0.05], [0.8, -2.8, 0.1], [0.95, -4.5, -0.3], [1.12, -5.8, -0.4], [1.18, -6.1, 0.3]],
    leg: [[0.3, -0.7, 0.05], [0.65, -1.5, 0.05], [0.82, -3, 0.1], [0.95, -4.7, -0.3], [1.12, -5.8, -0.4]],
    arm: [[0, 2.45, 0.05], [0.75, 2.7, 0], [1.35, 2.3, 0], [1.8, 1, 0.05], [2.65, -0.6, 0.25]] },
};
// [the organs that light up, where the camera looks: height (null: the whole body), distance]
const VIEW = {
  sugar: [["pancreas", "vessels", "heart"], null], eyes: [["eyes"], null, 5], heart: [["heart", "vessels"], 1.9, 9], brain: [["brain"], 3.95, 7],
  kidneys: [["kidneyL", "kidneyR"], 0.65, 8], feet: [["nerves", "feet"], -4, 12],
};
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (points) => new THREE.CatmullRomCurve3(points.map((p) => v(...p)));

function build(at, world, camera, controls, host) {
  const parts = {};
  const part = (name, mesh) => { (parts[name] ||= []).push(mesh); world.add(mesh); return mesh; };
  const ball = (r, x, y, z, material) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), material); m.position.set(x, y, z); return m; };
  const soft = (color) => pbr({ color, transparent: true });
  const side = (points, s) => curve(points.map(([x, y, z]) => [x * s, y, z]));
  const line = (name, path, r, color) => part(name, new THREE.Mesh(new THREE.TubeGeometry(path, 60, r, 8), soft(color)));
  for (const s of [-1, 1]) {
    part("eyes", ball(0.08, s * 0.19, at.eye, 0.55, soft("#e9f4f7")));
    part("eyes", ball(0.037, s * 0.19, at.eye, 0.64, soft("#2b5d6e")));
    line("nerves", side(at.nerve, s), 0.028, "#f4d35e"); // the long nerves to the feet
    line("vessels", side(at.leg, s), 0.04, "#b3322c"); line("vessels", side(at.arm, s), 0.035, "#b3322c");
    part("feet", ball(0.24, s * at.feet[0], at.feet[1], at.feet[2], soft("#e59a6a"))).scale.set(0.9, 0.7, 1.7);
  }
  // sugar in the blood: white grains running along the main vessels
  const trunk = [[0.15, 2.1, 0.1], [0.05, 1.2, 0], [0, 0.1, 0.05]];
  const routes = [-1, 1].flatMap((s) => [side([...trunk, ...at.leg], s), side(at.arm, s)]);
  const sugar = pbr({ color: "#ffffff", emissive: "#ffe9a8", emissiveIntensity: 0.9 });
  const grains = Array.from({ length: 70 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), sugar); world.add(m); return { m, route: routes[i % 4], at: (i / 70) * 4 % 1 }; });

  let topic = "sugar", pulse = null;
  const light = () => {
    pulse?.kill();
    const [names, height, near] = VIEW[topic], y = topic === "eyes" ? at.eye : height ?? at.whole[0], far = near ?? at.whole[1], duration = still() ? 0 : 1.3, hot = [];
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

  new GLTFLoader().load(at.url, (file) => {
    const found = [];
    file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) {
      if (o.name === "body") { const m = new THREE.Mesh(o.geometry, glass()); m.renderOrder = 2; world.add(m); }
      else if (["pancreas", "heart", "vessels", "kidneyL", "kidneyR", "liver", "stomach", "brain"].includes(o.name)) part(o.name, new THREE.Mesh(o.geometry, soft({ pancreas: "#e0b15e", heart: "#c0392b", vessels: "#b3322c", liver: "#8e3b2e", stomach: "#d98880", brain: "#d9a0a8" }[o.name] || "#a8453a")));
    }
    light();
  });

  const [, , knee] = at.nerve, leg = at.leg[2];
  const NAMED = { sugar: [["Heart", 1, 0.3, 1.9], ["Pancreas", 1, 0.25, 0.8], ["Sugar in the blood", -1, -at.arm[2][0], at.arm[2][1]]], eyes: [["Eyes", 1, 0.19, at.eye]], heart: [["Heart", 1, 0.3, 1.9], ["Blood vessels", -1, -leg[0], leg[1]]],
    brain: [["Brain", 1, 0.2, 4.1]], kidneys: [["Kidneys", 1, 0.47, 0.65]], feet: [["Nerves", -1, -knee[0], knee[1]], ["Feet", 1, at.feet[0], at.feet[1]]] };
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

const buildFemale = (...a) => build(BODY.female, ...a), buildMale = (...a) => build(BODY.male, ...a);

export default function Diabetes3D({ gender }) {
  const [topic, setTopic] = useState("sugar");
  const { host, failed } = useStage(/^m/i.test(gender || "") ? buildMale : buildFemale, topic, { distance: 22 });
  return (
    <div>
      {failed ? <p>The 3D picture cannot be shown on this device.</p> : <div className="ex-stage" ref={host} role="img" aria-label={`3D body showing: ${SUGAR[topic][0]}`} />}
      <div className="ex-chips">{Object.entries(SUGAR).map(([k, [title]]) => <button type="button" key={k} aria-pressed={k === topic} onClick={() => setTopic(k)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{SUGAR[topic][0]}</strong><p>{SUGAR[topic][1]}</p></div>
      <p className="ex-note">A drawing to explain what diabetes can do, not this patient's condition. Good control of sugar and blood pressure lowers these risks. Anatomy: HuBMAP Human Reference Atlas and BodyParts3D, © The Database Center for Life Science (both CC BY 4.0), simplified.</p>
    </div>
  );
}
