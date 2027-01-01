// A right ear cut open from the front, to show how we hear and what goes wrong.
// Shapes and the painted cut: blender/make_ear.py, in millimetres (x inwards, y up, z to the front).
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/ear.glb?url";
import cutUrl from "../assets/models/ear-cut.webp";
import { grained, pbr, still, useStage } from "./stage3d";
import { EAR } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const S = 0.085, v = (x, y, z) => new THREE.Vector3((x - 13) * S, (y - 22) * S, (z - 18) * S), { smoothstep } = THREE.MathUtils;
const front = (x, y) => 24 - 2.6 * (1 - smoothstep(x, -5, 8)) - 7 * smoothstep(x, 25, 34) * smoothstep(y, 17.5, 21); // the same as in make_ear.py
const line = (...p) => new THREE.CatmullRomCurve3(p.map((q) => v(...q)));
const SOUND = line([-52, 24, 46], [-32, 21, 33], [-14, 20, 21], [-3, 20, 20.5], [8, 20.6, 23.2], [18, 21.6, 24.3], [26, 22.2, 24.2]);
const NERVE = line([35, 25, 18], [36.5, 26, 14], [42, 28, 11.5], [49, 30.5, 9.5], [55, 31, 9]);
const LOOP = line([30.2, 27.6, 11.9], [29.5, 28.8, 11.5], [27.8, 29.2, 10.8], [26, 29, 10.2], [24.5, 27.8, 10.5], [23.8, 26, 11], [24.8, 24.2, 11.5], [26.5, 23.5, 12], [28.2, 23.2, 12.8], [30, 23.8, 13.2]); // the lower balance canal
// what each picture shows: where the camera looks (mm), from how far, turned how much to the outside and up; how far sound gets; how much the eardrum moves
const SHOW = {
  hear: { at: [10, 23, 18], far: 11.8, turn: -0.42, up: 0.1, reach: 1, move: 1, nerve: 14 },
  wax: { at: [9, 21, 20], far: 7, turn: -0.3, up: 0.12, reach: 0.5, move: 0, nerve: 0 },
  fluid: { at: [33, 19.5, 20], far: 5, turn: 0.12, up: 0.1, reach: 1, move: 0.15, nerve: 3 },
  hole: { at: [25, 22, 21], far: 5, turn: -0.5, up: 0.05, reach: 1, move: 0.35, nerve: 5 },
  inner: { at: [35, 25, 16], far: 5, turn: -0.15, up: 0.12, reach: 1, move: 1, nerve: 3 },
  spin: { at: [29, 27, 14], far: 4.4, turn: -0.1, up: 0.16, reach: 0, move: 0, nerve: 0 },
};
const LOOK = {
  skin: { roughness: 0.55, clearcoat: 0.12, sheen: 0.4, sheenColor: new THREE.Color("#ffb8a0"), sheenRoughness: 0.5 }, bone: { roughness: 0.72, clearcoat: 0.05 },
  drum: { roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }, tiny: { roughness: 0.4, clearcoat: 0.35 }, inner: { roughness: 0.28, clearcoat: 0.8 }, nerve: { roughness: 0.5, clearcoat: 0.3 },
  artery: { roughness: 0.35 }, tube: { roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }, fluid: { roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.72 }, wax: { roughness: 0.45, clearcoat: 0.5 },
};
const KIND = { drumTorn: "drum", hammer: "tiny", anvil: "tiny", stirrup: "tiny", fluidTube: "fluid" };

function build(world, camera, controls, host) {
  const calm = still(), ear = new THREE.Group(), parts = {}, on = { worn: { value: 0 }, beat: { value: 0 }, glow: { value: 0 }, clear: { value: 1 } };
  let name = "hear", gone = false, first = true, loud = 1;
  world.add(ear); world.environmentIntensity = 0.5;
  controls.enableZoom = true; controls.minDistance = 3; controls.maxDistance = 17; controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = 0.55; controls.minPolarAngle = 0.8; controls.maxPolarAngle = 2;
  world.children.find((x) => x.isDirectionalLight).intensity = 1.35;
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.7); rim.position.set(-7, 3, 1); world.add(rim);

  // the cut face: a painted sheet that follows the cut, just in front of it
  const sheet = new THREE.PlaneGeometry(85, 68, 170, 136).translate(13.5, 23, 0), p = sheet.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), y = p.getY(i), q = v(x, y, front(x, y) + 0.06); p.setXYZ(i, q.x, q.y, q.z); }
  sheet.computeVertexNormals();
  const map = new THREE.TextureLoader().load(cutUrl); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const face = new THREE.Mesh(sheet, pbr({ map, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.7, clearcoat: 0.08 })); face.visible = false; ear.add(face);

  const rings = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 56), new THREE.MeshBasicMaterial({ color: "#9fe6ff", transparent: true, depthWrite: false })); ear.add(m); return m; });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff3a8" }), 14); beads.frustumCulled = false; ear.add(beads);
  const crystals = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.042), pbr({ color: "#ffffff", emissive: "#ffe9b0", emissiveIntensity: 0.55, flatShading: true, depthTest: false, transparent: true }), 9); crystals.frustumCulled = false; crystals.renderOrder = 5; ear.add(crystals);

  const dress = () => {
    const { skin, drum, drumTorn, inner, wax, fluid, fluidTube } = parts;
    if (!skin) return;
    const taken = name === "spin"; // the hearing bones stand in front of the balance canals
    drum.visible = name !== "hole" && !taken; for (const k of ["hammer", "anvil", "stirrup"]) parts[k].visible = !taken; drumTorn.visible = name === "hole"; wax.visible = name === "wax"; fluid.visible = fluidTube.visible = name === "fluid"; crystals.visible = name === "spin";
    const clear = name === "spin"; if (inner.material.transparent !== clear) { inner.material.transparent = clear; inner.material.depthWrite = !clear; inner.material.needsUpdate = true; }
    const thin = name === "fluid"; if (drum.material.transparent !== thin) { drum.material.transparent = drum.material.forceSinglePass = thin; drum.material.opacity = thin ? 0.6 : 1; drum.material.needsUpdate = true; }
    drum.material.color.set(name === "fluid" ? "#ff9c8a" : "#ffffff");
    gsap.to(on.worn, { value: name === "inner" ? 1 : 0, duration: calm ? 0 : 1, overwrite: true }); gsap.to(on.clear, { value: clear ? 0.42 : 1, duration: 0, overwrite: true });
  };
  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const looks = {}, found = []; file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) {
      const kind = KIND[o.name] || o.name; looks[kind] ||= pbr({ vertexColors: true, ...LOOK[kind] });
      o.material = looks[kind]; parts[o.name] = o; o.scale.setScalar(S); o.position.copy(v(0, 0, 0)); ear.add(o);
    }
    grained(looks.skin, 1.6, 0.006); grained(looks.bone, 1.3, 0.006);
    // the spiral: a wave of light runs up it with the sound, and the worn part turns grey. Its place on the spiral is kept in the colour's fourth number
    looks.inner.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, on);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float worn, beat, glow, clear;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          float spot = (vColor.a - 0.1) / 0.9, lost = worn * step(0.02, vColor.a) * (1.0 - smoothstep(0.36, 0.46, spot));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.14, 0.13), lost); diffuseColor.a = clear;`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vColor.a > 0.05) { float d = fract(beat - spot * 0.8); totalEmissiveRadiance += vec3(0.25, 0.85, 1.0) * glow * (1.0 - lost) * smoothstep(0.22, 0.0, abs(d - 0.22)); }");
    };
    face.visible = true; dress();
  }, undefined, () => !gone && host.dispatchEvent(new Event("lost")));

  const tag = (text, side, at, hot) => ({ text, side, at: v(...at), hot });
  const canal = tag("Ear canal", -1, [10, 18, 23.5]), drumT = tag("Eardrum", -1, [26.5, 22.6, 24]), bonesT = tag("Tiny bones", -1, [29, 28.5, 23]), spiral = tag("Cochlea", 1, [38, 24, 19]), nerveT = tag("Nerve", 1, [47, 29.5, 12]), tubeT = tag("Tube to nose", 1, [47, 10, 27]), loops = tag("Balance", 1, [29.3, 34, 15]);
  const NAMED = {
    hear: [tag("Outer ear", -1, [-22, 40, 20]), canal, tag("Eardrum", -1, [27.5, 20.3, 24]), { ...bonesT, side: 1 }, spiral, nerveT, tubeT, loops],
    wax: [tag("Wax", -1, [8, 20, 25], true), { ...drumT, side: 1 }],
    fluid: [tag("Fluid", -1, [33, 20, 21], true), tag("Sore eardrum", -1, [27.5, 21.5, 24], true), bonesT, { ...tubeT, at: v(41, 14.3, 27) }, spiral],
    hole: [tag("Hole", -1, [29.3, 20.6, 22.8], true), { ...bonesT, side: 1 }, canal, spiral],
    inner: [tag("Worn part", 1, [39.8, 24, 18], true), tag("Still works", 1, [36, 27.2, 20.5]), nerveT, bonesT],
    spin: [tag("Crystals", -1, [25, 24.2, 11.8], true), tag("Balance canals", 1, [29.6, 33.8, 14]), spiral],
  };
  const tags = labels(host, camera, () => (parts.skin ? NAMED[name].filter((n) => camera.aspect > 1.25 || name !== "hear" || !["Ear canal", "Balance", "Tube to nose"].includes(n.text)) : [])), spot = new THREE.Object3D(), ahead = new THREE.Vector3(), z = v(0, 0, 0);
  const rock = (o, a, x, y) => { o.rotation.z = a; o.position.set(z.x + S * (x - x * Math.cos(a) + y * Math.sin(a)), z.y + S * (y - x * Math.sin(a) - y * Math.cos(a)), z.z); }; // tip about a front-to-back line through x, y
  return {
    set(next) {
      name = next; dress();
      const { at, far, turn, up } = SHOW[name], to = v(...at), o = { duration: first || calm ? 0 : 1.2, ease: "power3.inOut", overwrite: true }; first = false;
      gsap.to(controls.target, { x: to.x, y: to.y, z: to.z, ...o });
      gsap.to(camera.position, { x: to.x + far * Math.sin(turn) * Math.cos(up), y: to.y + far * Math.sin(up), z: to.z + far * Math.cos(turn) * Math.cos(up), ...o });
    },
    frame(now) {
      const t = calm ? 0.35 : now, s = SHOW[name];
      loud += (s.move - loud) * (calm ? 1 : 0.06);
      rings.forEach((m, i) => {
        const u = (t * 0.28 + i / rings.length) % 1, fade = Math.min(1, u * 5, (s.reach - u) * 9);
        m.visible = !!parts.skin && fade > 0; if (!m.visible) return;
        SOUND.getPointAt(u, m.position); SOUND.getPointAt(Math.min(1, u + 0.02), ahead); if (u < 0.98) m.lookAt(ahead.add(world.position));
        m.scale.setScalar(S * (2.7 + 9.4 * (1 - smoothstep(u, 0.05, 0.5)))); m.material.opacity = 0.85 * fade;
      });
      if (parts.skin) {
        const a = calm ? 0 : Math.sin(t * 16) * 0.045 * loud, push = calm ? 0 : Math.sin(t * 16) * 0.3 * loud * S;
        rock(parts.hammer, a, 29.5, 27.5); rock(parts.anvil, a, 29.5, 27.5);
        parts.stirrup.position.set(z.x + push * 0.5, z.y + push * 0.2, z.z); parts.drum.position.set(z.x + push * 0.6, z.y + push * 0.3, z.z);
        on.beat.value = t * 0.9; on.glow.value = name === "spin" || name === "wax" ? 0 : Math.max(0.15, loud) * 0.75;
      }
      beads.visible = !!parts.skin && s.nerve > 0;
      if (beads.visible) { for (let i = 0; i < 14; i += 1) { const u = (t * 0.5 + i / 14) % 1; NERVE.getPointAt(u, spot.position); spot.position.z += 0.17 * Math.min(1, u * 4); spot.rotation.set(0, 0, 0); spot.scale.setScalar(i * s.nerve % 14 < s.nerve ? Math.min(1, u * 8, (1 - u) * 8) + 0.001 : 0.001); spot.updateMatrix(); beads.setMatrixAt(i, spot.matrix); } beads.instanceMatrix.needsUpdate = true; }
      if (crystals.visible) { for (let i = 0; i < 9; i += 1) { const u = 0.5 + 0.3 * Math.sin(t * 0.9) + (i - 4) * 0.022; LOOP.getPointAt(u, spot.position); spot.position.x += ((i * 7) % 5 - 2) * 0.008; spot.position.y += ((i * 3) % 5 - 2) * 0.008; spot.rotation.set(i + t, i * 2, t * 0.7); spot.scale.setScalar(0.7 + (i % 3) * 0.2); spot.updateMatrix(); crystals.setMatrixAt(i, spot.matrix); } crystals.instanceMatrix.needsUpdate = true; }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf([camera.position, controls.target, on.worn, on.clear]); map.dispose(); tags.remove(); },
  };
}

export default function Ear3D({ start = "hear" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 12.6, turn: 1.15, prepare: true });
  useEffect(() => { const el = host.current, hit = () => setLost(true); el?.addEventListener("lost", hit); return () => el?.removeEventListener("lost", hit); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of an ear cut open: ${EAR[name][0]}`} />
      <div className="ex-chips">{Object.entries(EAR).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{EAR[name][0]}</strong><p>{EAR[name][1]}</p></div>
      <p className="ex-note">A model to explain, not this patient&apos;s ear. The movements are shown much larger than they are. Drag to turn it. Bone and inner parts: OpenEar library (Sieber and others, CC BY 4.0), adapted; the outer ear, skin and soft parts are drawn.</p>
    </div>
  );
}
