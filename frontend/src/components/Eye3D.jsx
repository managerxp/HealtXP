// An eye cut in half, to show a patient what is wrong: healthy, cataract, the new lens, glaucoma, diabetes, detachment.
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/eye.glb?url";
import { pbr, still, useStage } from "./stage3d";
import { EYE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const tube = (points, r, material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, r, 8), material);
// a point on the inside of the back wall: "up" and "back" are angles from the very back of the eye
// (the real retina is a little shallower front to back than it is tall)
const wall = (up, side, s = 1) => v(2.34 * s * Math.cos(up) * Math.cos(side), 2.6 * s * Math.sin(up), -2.6 * s * Math.cos(up) * Math.sin(side));

function build(world, camera, controls, host) {
  const eye = new THREE.Group(); world.add(eye);
  const add = (m, parent = eye) => { parent.add(m); return m; };
  const both = THREE.DoubleSide;
  // the eye itself, cut in half (HuBMAP, blender/make_real_parts.py); the pieces arrive when the file has loaded
  const piece = (look) => add(new THREE.Mesh(new THREE.BufferGeometry(), pbr({ side: both, ...look })));
  const clear = new THREE.Color("#cfeeff"), cloudy = new THREE.Color("#d9c58a");
  const parts = {
    sclera: piece({ color: "#f1ede4" }), choroid: piece({ color: "#7a2e22", roughness: 0.7 }), retina: piece({ color: "#d0644a", roughness: 0.55 }),
    cornea: piece({ color: "#bfe8ff", transparent: true, opacity: 0.35, roughness: 0.02, clearcoat: 1, depthWrite: false }),
    iris: piece({ color: "#4a7a78" }), ciliary: piece({ color: "#a8695a", roughness: 0.6 }),
    lens: piece({ color: clear.clone(), transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1 }),
  };
  const { retina, lens } = parts;
  let rest = null;
  // the artificial lens with its two arms
  const iol = add(new THREE.Group()); iol.position.x = -1.85;
  const plastic = pbr({ color: "#7fe3ff", transparent: true, opacity: 0.75, roughness: 0.05, clearcoat: 1 });
  add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), plastic), iol).scale.x = 0.22;
  for (const s of [1, -1]) add(tube([v(0, s * 0.72, 0), v(0, s * 1.1, 0.25 * s), v(0, s * 0.85, 0.75 * s)], 0.035, plastic), iol);
  // nerve, its head on the back wall, the sharp-sight spot and the vessels
  const nerveMat = pbr({ color: "#e7c873", roughness: 0.6 });
  const nerve = add(tube([v(2.85, -0.5, -0.35), v(3.6, -0.75, -0.4), v(4.6, -1.3, -0.4)], 0.34, nerveMat));
  const head = wall(-0.18, 0.12);
  const disc = add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 16), pbr({ color: "#f0b778" })));
  disc.position.copy(head); disc.lookAt(0, 0, 0); disc.scale.z = 0.22;
  const cup = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 16), pbr({ color: "#fdf1d8" })));
  cup.position.copy(head).multiplyScalar(0.975); cup.lookAt(0, 0, 0);
  const macula = add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12), pbr({ color: "#8f2f22" })));
  macula.position.copy(wall(0.05, 0.42)); macula.lookAt(0, 0, 0); macula.scale.z = 0.15;
  const blood = pbr({ color: "#8e1c14", roughness: 0.3 });
  const vessels = add(new THREE.Group());
  for (const [u, s] of [[0.55, 0.5], [0.9, 1.1], [-0.6, 0.55], [-0.85, 1.2], [0.25, 1.5]])
    add(tube([wall(-0.18, 0.12), wall(-0.18 + (u + 0.18) * 0.45, 0.12 + s * 0.3), wall(u, s * 0.75), wall(u * 1.25, s)], 0.028, blood), vessels);
  // diabetes: bleeds and fatty spots
  const spots = add(new THREE.Group());
  [[0.3, 0.7], [0.5, 1.0], [-0.35, 0.8], [0.15, 1.3], [-0.55, 1.35], [0.7, 0.35], [-0.1, 0.55], [0.4, 1.55], [-0.4, 0.3], [0.02, 0.95]].forEach(([u, s], i) => {
    const dot = add(new THREE.Mesh(new THREE.SphereGeometry(i % 3 ? 0.11 : 0.085, 16, 12), pbr({ color: i % 3 ? "#5e0d0d" : "#f4d35e", emissive: i % 3 ? "#000000" : "#5a4a00" })), spots);
    dot.position.copy(wall(u, s, 0.99));
  });
  // glaucoma: pressure pushing back
  const arrows = add(new THREE.Group());
  const push = pbr({ color: "#ff9d0a", emissive: "#a85a00" });
  for (const y of [1.0, 0, -1.0]) {
    const a = new THREE.Group(); a.position.set(0, y, -0.4);
    const stem = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 16), push), a); stem.rotation.z = Math.PI / 2;
    const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 24), push), a); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.6;
    arrows.add(a);
  }
  // light: beads travelling in from the left and meeting on the retina
  const beam = pbr({ color: "#fff6a8", emissive: "#ffdd33", emissiveIntensity: 1.6 });
  const focus = wall(0.05, 0.42, 0.99);
  const beads = [];
  for (const y of [0.55, 0, -0.55]) for (let i = 0; i < 9; i++) { const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), beam)); beads.push({ b, y, i }); }

  const k = { cloud: 0, iol: 0, lens: 1, cup: 1, spots: 0, peel: 0, press: 0 }; // what the chosen condition changes, eased by GSAP
  const TARGET = { normal: {}, cataract: { cloud: 1 }, iol: { iol: 1, lens: 0 }, glaucoma: { cup: 2.1, press: 1 }, retinopathy: { spots: 1 }, detachment: { peel: 1 } };
  const apply = () => {
    lens.visible = k.lens > 0.01; lens.position.y = (1 - k.lens) * 3.6;
    lens.material.color.lerpColors(clear, cloudy, k.cloud); lens.material.opacity = 0.45 + 0.52 * k.cloud; lens.material.roughness = 0.05 + 0.7 * k.cloud;
    iol.visible = k.iol > 0.01; iol.position.y = (1 - k.iol) * 3.6;
    cup.scale.set(k.cup, k.cup, 0.22); nerveMat.color.set("#e7c873").lerp(new THREE.Color("#8d8578"), k.press); nerve.scale.setScalar(1);
    spots.visible = k.spots > 0.01; spots.children.forEach((s, i) => s.scale.setScalar(Math.max(0.001, gsap.utils.clamp(0, 1, k.spots * 10 - i))));
    arrows.visible = k.press > 0.01; arrows.scale.setScalar(Math.max(0.001, k.press));
    if (!rest) return;
    // the upper back of the retina lifts off the wall
    const p = retina.geometry.attributes.position;
    for (let n = 0; n < p.count; n++) {
      const x = rest[n * 3], y = rest[n * 3 + 1], z = rest[n * 3 + 2];
      const w = gsap.utils.clamp(0, 1, (y - 0.2) / 1.2) * gsap.utils.clamp(0, 1, (x + 0.8) / 1.5) * gsap.utils.clamp(0, 1, (2.75 - y) / 0.6);
      const f = 1 - 0.34 * k.peel * w * (1 + 0.12 * Math.sin(y * 6 + z * 4));
      p.setXYZ(n, x * f, y * f, z * f);
    }
    p.needsUpdate = true; retina.geometry.computeVertexNormals();
    vessels.visible = k.peel < 0.3;
  };
  new GLTFLoader().load(modelUrl, (file) => {
    file.scene.traverse((o) => {
      if (!o.isMesh || !parts[o.name]) return;
      if (o.name === "lens") { // the lens moves (surgery), so it turns about its own middle
        o.geometry.computeBoundingBox();
        const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
        o.geometry.translate(-c.x, -c.y, -c.z); lens.position.set(c.x, lens.position.y, c.z);
      }
      parts[o.name].geometry = o.geometry;
    });
    rest = retina.geometry.attributes.position.array.slice();
    apply();
  });
  let tween;
  const tag = (text, side, at) => ({ text, side, at });
  const names = [tag("Cornea", -1, v(-3.4, 0.6, 0)), tag("Iris", -1, v(-2.3, -1.25, 0)), tag("Retina", 1, wall(0.75, 0.7)), tag("Optic nerve", 1, v(3.9, -0.95, -0.4))];
  const tags = labels(host, camera, () => [...names, tag(k.iol > 0.5 ? "New lens" : k.cloud > 0.5 ? "Cloudy lens" : "Lens", -1, v(-1.85, k.iol > 0.5 ? 0.5 : 0.95, 0.5)),
    ...(k.spots > 0.5 ? [{ ...tag("Bleeding and spots", 1, wall(0.3, 0.7)), hot: true }] : []), ...(k.peel > 0.5 ? [{ ...tag("Retina come away", 1, v(1.1, 1.5, -0.8)), hot: true }] : []),
    ...(k.press > 0.5 ? [{ ...tag("Damaged nerve head", 1, disc.position), hot: true }] : [])]);
  return {
    set(name) {
      tween?.kill();
      tween = gsap.to(k, { cloud: 0, iol: 0, lens: 1, cup: 1, spots: 0, peel: 0, press: 0, ...TARGET[name], duration: still() ? 0 : 1.4, ease: "power2.inOut", onUpdate: apply, onComplete: apply });
    },
    frame(t) {
      const time = still() ? 0 : t;
      beads.forEach(({ b, y, i }) => {
        const s = (time * 0.22 + i / 9) % 1; // 0 far left, 0.45 at the lens, 1 on the retina
        if (s < 0.45) b.position.set(-6 + (s / 0.45) * 4.15, y, 0.02);
        else {
          const q = (s - 0.45) / 0.55, scatter = k.cloud * q;
          b.position.set(-1.85 + (focus.x + 1.85) * q, y * (1 - q) + focus.y * q + Math.sin(i * 7 + y * 9) * scatter * 1.3, focus.z * q + Math.cos(i * 5 + y * 3) * scatter * 0.9);
        }
        b.visible = s < 0.45 || k.cloud < 0.5 || i % 2 === 0;
      });
      arrows.position.x = 0.9 + Math.sin(time * 3) * 0.18;
      tags.update();
    },
    stop() { tween?.kill(); tags.remove(); },
  };
}

export default function Eye3D({ start = "normal" }) {
  const [name, setName] = useState(start);
  const { host, failed } = useStage(build, name, { distance: 17, turn: 0.55 });
  return (
    <div>
      {failed ? <p>The 3D picture cannot be shown on this device.</p> : <div className="ex-stage" ref={host} role="img" aria-label={`3D picture of an eye: ${EYE[name][0]}`} />}
      <div className="ex-chips">{Object.entries(EYE).map(([k, [title]]) => <button type="button" key={k} aria-pressed={k === name} onClick={() => setName(k)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{EYE[name][0]}</strong><p>{EYE[name][1]}</p></div>
      <p className="ex-note">A drawing to explain, not this patient's eye. Drag to turn it. Anatomy: HuBMAP Human Reference Atlas (CC BY 4.0), simplified.</p>
    </div>
  );
}
