// The baby in the womb, week by week. The baby is our own Blender model (blender/make_baby.py).
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/baby.glb?url";
import { pbr, still, useStage } from "./stage3d";
import { babyStage } from "../utils/explain";
import "./Explain.css";

// where the belly, the eye and the chest are on each model
const AT = {
  w8: { belly: [-0.25, -0.35, 0], eye: [-0.6, 0.95, 0.78], heart: [0, 0, 0.55] },
  w14: { belly: [-0.1, -0.45, 0], eye: [-0.95, 1.2, 0.62], heart: [0.15, 0, 0.45] },
  w22: { belly: [-0.2, -0.5, 0], eye: [-0.9, 1.2, 0.52], heart: [0.15, 0, 0.55] },
  w34: { belly: [-0.3, -0.5, 0], eye: [-0.86, 1.2, 0.48], heart: [0.15, 0, 0.68] },
};

function build(world) {
  const womb = new THREE.Group(); world.add(womb);
  const wall = new THREE.Mesh(new THREE.SphereGeometry(3.3, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { colour: { value: new THREE.Color("#ff9aa8") } },
    vertexShader: "varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); e = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform vec3 colour; varying vec3 n, e; void main(){ float edge = pow(1.0 - abs(dot(normalize(n), normalize(e))), 1.8); gl_FragColor = vec4(colour, 0.08 + edge * 0.6); }",
  }));
  wall.scale.set(0.95, 1.08, 0.85); wall.renderOrder = 2; womb.add(wall);
  const placenta = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), pbr({ color: "#8f2f3f", roughness: 0.6 }));
  placenta.position.set(2.45, 0.9, -0.7); placenta.rotation.z = -0.35; placenta.scale.set(0.3, 1, 0.8); womb.add(placenta);
  const skin = pbr({ color: "#eaa78f", roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color("#ffd0c2") });
  const baby = new THREE.Group(); womb.add(baby);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), pbr({ color: "#ff5a6e", emissive: "#ff2244", transparent: true, opacity: 0.8, depthTest: false }));
  heart.renderOrder = 1; baby.add(heart);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), pbr({ color: "#5a3a36" })); baby.add(eye);
  const cordMat = pbr({ color: "#b0607a", roughness: 0.4 });
  let cord = null;
  const meshes = {};
  let week = 20, shown = null, loaded = false;

  const show = () => {
    if (!loaded) return;
    const id = babyStage(week)[1], at = AT[id], size = gsap.utils.mapRange(4, 40, 0.34, 1.3, week), duration = still() ? 0 : 1.1;
    const head = week >= 32 ? Math.PI * 0.88 : 0; // head down towards the end
    if (id !== shown) {
      for (const [name, m] of Object.entries(meshes)) m.visible = name === id;
      eye.position.set(...at.eye); heart.position.set(...at.heart);
      if (shown && !still()) gsap.fromTo(baby.scale, { x: size * 0.8, y: size * 0.8, z: size * 0.8 }, { x: size, y: size, z: size, duration, ease: "back.out(1.6)", overwrite: true });
      shown = id;
    }
    gsap.to(baby.scale, { x: size, y: size, z: size, duration, ease: "power2.out", overwrite: true });
    gsap.to(baby.rotation, { z: head, duration: duration * 1.4, ease: "power2.inOut", overwrite: true });
    // the cord, from the belly to the placenta
    const from = new THREE.Vector3(...at.belly).multiplyScalar(size).applyAxisAngle(new THREE.Vector3(0, 0, 1), head), to = new THREE.Vector3(2.15, 0.75, -0.6);
    const curve = new THREE.CatmullRomCurve3([from, new THREE.Vector3(from.x - 0.9, from.y - 0.7, 0.9), new THREE.Vector3(0.9, -2, 0.5), new THREE.Vector3(2, -0.8, -0.2), to]);
    if (cord) { womb.remove(cord); cord.geometry.dispose(); }
    cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.05 + 0.08 * (week / 40), 10), cordMat); womb.add(cord);
  };

  new GLTFLoader().load(modelUrl, (file) => {
    const found = [];
    file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) { const m = new THREE.Mesh(o.geometry, skin); m.visible = false; meshes[o.name] = m; baby.add(m); }
    loaded = true; show();
  });

  return {
    set(w) { week = w; show(); },
    frame(t) {
      if (still()) return;
      baby.position.set(Math.sin(t * 0.5) * 0.08, Math.sin(t * 0.8) * 0.12, 0);
      heart.scale.setScalar(1 + Math.max(0, Math.sin(t * 9)) ** 6 * 0.5); // quicker than an adult heart
    },
  };
}

export default function Pregnancy3D({ start }) {
  const now = Number.isFinite(start) ? Math.round(gsap.utils.clamp(4, 40, start)) : 20;
  const [week, setWeek] = useState(now);
  const { host, failed } = useStage(build, week, { distance: 14 });
  const [, , title, size, text] = babyStage(week);
  return (
    <div>
      {failed ? <p>The 3D picture cannot be shown on this device.</p> : <div className="ex-stage" ref={host} role="img" aria-label={`3D picture of a baby at week ${week}`} />}
      <label className="ex-slider">Week {week}
        <input type="range" min="4" max="40" value={week} onChange={(e) => setWeek(Number(e.target.value))} />
      </label>
      {Number.isFinite(start) && week !== now && <div className="ex-chips"><button type="button" onClick={() => setWeek(now)}>Back to this patient's week ({now})</button></div>}
      <div aria-live="polite" className="ex-text"><strong>{title}</strong> <span>({size})</span><p>{text}</p></div>
      <p className="ex-note">A drawing to explain, not this patient's scan. Sizes and timings are typical ones and vary. Drag to turn it.</p>
    </div>
  );
}
