// A cut block of skin, to show what healthy skin is made of and what common problems do to it.
// The block's pictures and heights: blender/make_skin.py. Hairs, glands and vessels: blender/make_skin_parts.py. x right, y up, z to the front.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/skin/skin.glb?url";
import heightsUrl from "../assets/models/skin/heights.bin?url";
import { pbr, still, useStage } from "./stage3d";
import { SKIN } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const files = import.meta.glob("../assets/models/skin/*.webp", { eager: true, query: "?url", import: "default" });
const url = (name) => files[`../assets/models/skin/${name}.webp`];
const NAMES = Object.keys(SKIN), S = 0.62, LOW = -5.6, TALL = 7, NX = 201, NZ = 121; // the same order, sizes and limits as in make_skin.py
const v = (x, y, z = 3.1) => new THREE.Vector3(x * S, (y + 2.2) * S, (z - 1.2) * S);
// where the camera looks, from how far, how much from the side and from above
const SHOW = {
  normal: { at: [0, -1.9, 1.5], far: 11.6, turn: -0.4, up: 0.36 },
  acne: { at: [1.5, -0.9, 2], far: 9, turn: -0.32, up: 0.42 },
  eczema: { at: [0.3, -0.5, 1.8], far: 9.4, turn: -0.3, up: 0.56 },
  fungal: { at: [0.1, -0.4, 1.4], far: 10.6, turn: -0.28, up: 0.66 },
  psoriasis: { at: [0.2, -0.5, 1.5], far: 10, turn: -0.3, up: 0.56 },
  vitiligo: { at: [0, -0.5, 1.2], far: 11, turn: -0.3, up: 0.6 },
};
const ONLY = { follicleB: (n) => n !== "acne", hairB: (n) => n !== "acne", sac: (n) => n === "acne", pus: (n) => n === "acne", plug: (n) => n === "acne", germs: (n) => n === "acne", threads: (n) => n === "fungal",
  loopsRed: (n) => n !== "psoriasis" && n !== "eczema", loopsBlue: (n) => n !== "psoriasis" && n !== "eczema", loopsRedWide: (n) => n === "psoriasis", loopsBlueWide: (n) => n === "psoriasis", loopsRedSore: (n) => n === "eczema", loopsBlueSore: (n) => n === "eczema" };
const WET = new Set(["glandA", "glandB", "pus", "sweat", "artery", "vein", "sac"]);

function build(world, camera, controls, host) {
  const calm = still(), block = new THREE.Group(), parts = {}, loader = new THREE.TextureLoader(), ready = {}, kept = [];
  let name = "normal", gone = false, first = true, heights = null, shown = null;
  world.add(block); world.environmentIntensity = 0.42;
  controls.enableZoom = true; controls.minDistance = 5; controls.maxDistance = 19; controls.minAzimuthAngle = -1.2; controls.maxAzimuthAngle = 1.2; controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.6;
  const sun = world.children.find((x) => x.isDirectionalLight); sun.intensity = 1.45; sun.position.set(-7, 7, 6); // low and from the side, so bumps and scales show

  const lost = () => !gone && host.dispatchEvent(new Event("lost"));
  const picture = (file, colour = true) => new Promise((done, fail) => { loader.load(url(file), (t) => { if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; kept.push(t); done(t); }, undefined, fail); });
  const sheet = (cols, rows, material) => { // a grid of points, put in place by shape()
    const g = new THREE.BufferGeometry(), index = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cols * rows * 3), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(cols * rows * 2), 2));
    for (let j = 0; j < rows - 1; j += 1) for (let i = 0; i < cols - 1; i += 1) { const a = j * cols + i, b = a + cols; index.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setIndex(index); const m = new THREE.Mesh(g, material); m.visible = false; m.frustumCulled = false; block.add(m); return m;
  };
  const top = sheet(NX, NZ, pbr({ roughness: 0.62, clearcoat: 0.1 })), face = sheet(NX, 2, pbr({ roughness: 0.55, clearcoat: 0.25 }));
  const ends = [-1, 1].map(() => sheet(NZ, 2, pbr({ roughness: 0.6, clearcoat: 0.15 })));
  const high = (i, j) => heights[(NAMES.indexOf(name) * NZ + j) * NX + i] / 10000;
  const shape = () => {
    const put = (m, k, x, y, z, a, b) => { m.geometry.attributes.position.setXYZ(k, x * S, (y + 2.2) * S, (z - 1.2) * S); m.geometry.attributes.uv.setXY(k, a, b); };
    for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) put(top, j * NX + i, i / 20 - 5, high(i, j), j / 20 - 3, i / (NX - 1), 1 - j / (NZ - 1));
    for (let i = 0; i < NX; i += 1) { const h = high(i, NZ - 1); put(face, i, i / 20 - 5, h, 3, i / (NX - 1), (h - LOW) / TALL); put(face, NX + i, i / 20 - 5, LOW, 3, i / (NX - 1), 0); }
    ends.forEach((m, k) => { for (let j = 0; j < NZ; j += 1) { const q = k ? NZ - 1 - j : j, h = high(k * (NX - 1), q); put(m, j, k * 10 - 5, h, q / 20 - 3, q / (NZ - 1), (h - LOW) / TALL); put(m, NZ + j, k * 10 - 5, LOW, q / 20 - 3, q / (NZ - 1), 0); } });
    for (const m of [top, face, ...ends]) { m.geometry.attributes.position.needsUpdate = m.geometry.attributes.uv.needsUpdate = true; m.geometry.computeVertexNormals(); m.visible = true; }
  };
  const dress = async () => { // put on the chosen skin once its pictures have come
    const want = name;
    try {
      ready[want] ||= Promise.all([picture(`top-${want}`), picture(`topn-${want === "vitiligo" ? "normal" : want}`, false), picture(`cut-${want}`), picture(`cutn-${want}`, false)]);
      const [a, b, c, d] = await ready[want]; await begun;
      if (gone || want !== name) return;
      const fresh = !top.material.map; Object.assign(top.material, { map: a, normalMap: b }); Object.assign(face.material, { map: c, normalMap: d }); top.material.normalScale.setScalar(1.1);
      if (fresh) top.material.needsUpdate = face.material.needsUpdate = true;
      shown = want; shape();
      for (const [key, o] of Object.entries(parts)) o.visible = ONLY[key] ? ONLY[key](want) : true;
    } catch { lost(); }
  };
  const begun = Promise.all([
    fetch(heightsUrl).then((r) => { if (!r.ok) throw new Error("heights"); return r.arrayBuffer(); }).then((b) => { heights = new Int16Array(b); }),
    new GLTFLoader().loadAsync(modelUrl).then((file) => {
      if (gone) return;
      const found = [], dry = pbr({ vertexColors: true, roughness: 0.55, clearcoat: 0.15 }), wet = pbr({ vertexColors: true, roughness: 0.32, clearcoat: 0.6 }); file.scene.traverse((o) => o.isMesh && found.push(o));
      for (const o of found) { parts[o.name] = o; o.material = WET.has(o.name) ? wet : dry; o.scale.setScalar(S); o.position.copy(v(0, 0, 0)); o.visible = false; block.add(o); }
    }),
    Promise.all([picture("side-0"), picture("side-1")]).then((t) => ends.forEach((m, k) => { m.material.map = t[k]; m.material.needsUpdate = true; })),
  ]);
  begun.catch(lost);

  // things that move: new cells rising to the surface, or water leaving through the cracks
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1, emissiveIntensity: 0.35 }), 20); drops.frustumCulled = false; drops.visible = false; block.add(drops);
  const spot = new THREE.Object3D(), CRACKS = [-1.7, -0.55, 1.25, 3];
  const surface = (x) => high(Math.round((x + 5) * 20), NZ - 1);
  const t_ = (text, side, at, hot) => ({ text, side, at: v(...at), hot });
  const NAMED = {
    normal: [t_("Hair", -1, [-2.1, 1.3]), t_("Top layer", -1, [-3.4, -0.35]), t_("Nerve", -1, [-4.2, -2.6]), t_("Hair root", -1, [-3.1, -3.9]), t_("Oil gland", 1, [2.75, -1.7, 3.3]), t_("Muscle", 1, [3.3, -1.1]), t_("Sweat gland", 1, [0.5, -3.3, 3.2]), t_("Blood vessels", 1, [4.2, -4.5]), t_("Fat", 1, [2.6, -5.3])],
    acne: [t_("Blackhead", -1, [-0.2, 0.05, 0.2]), t_("Plug", 1, [2.3, 0.6, 3.2], true), t_("Pus and germs", 1, [2.5, -1.2, 3.25], true), t_("Oil gland", 1, [2.85, -2.05, 3.2]), t_("Sweat gland", -1, [0, -3.3, 3.2])],
    eczema: [t_("Cracks", -1, [-1.7, 0.1, 3.05], true), t_("Water leaves", 1, [1.25, 0.7, 3.1], true), t_("Dry, sore skin", 1, [2, 0.2, 1], true), t_("Wide vessels", -1, [-0.62, -1.1])],
    fungal: [t_("Scaly edge", -1, [-2.3, 0.2, 1.9], true), t_("Fungus", 1, [2.1, 0, 3.05], true), t_("Clearer middle", 1, [0.6, 0, 0.6])],
    psoriasis: [t_("Silvery scales", 1, [1.8, 0.5, 0.8], true), t_("Thick top layer", -1, [-1.6, -0.5], true), t_("Wide vessels", 1, [1.24, -0.75]), t_("Normal", -1, [-4.2, -0.3])],
    vitiligo: [t_("No colour cells", 1, [1.3, -0.45], true), t_("Colour cells", -1, [-3.9, -0.5]), t_("White patch", 1, [1.6, 0.05, 1], true)],
  };
  const tags = labels(host, camera, () => (shown === name ? NAMED[name].filter((n) => camera.aspect > 1.25 || name !== "normal" || !["Muscle", "Fat", "Hair"].includes(n.text)) : []));
  return {
    set(next) {
      name = next; dress();
      const { at, far, turn, up } = SHOW[name], to = v(...at), o = { duration: first || calm ? 0 : 1.2, ease: "power3.inOut", overwrite: true }; first = false;
      gsap.to(controls.target, { x: to.x, y: to.y, z: to.z, ...o });
      gsap.to(camera.position, { x: to.x + far * Math.sin(turn) * Math.cos(up), y: to.y + far * Math.sin(up), z: to.z + far * Math.cos(turn) * Math.cos(up), ...o });
    },
    frame(now) {
      const t = calm ? 0.45 : now, water = name === "eczema", cells = name === "normal" || name === "psoriasis";
      drops.visible = shown === name && (water || cells);
      if (drops.visible) {
        drops.material.color.set(water ? "#8fd8f2" : "#fff0c9"); drops.material.emissive.set(water ? "#2b9cc4" : "#ffcf70");
        for (let i = 0; i < 20; i += 1) {
          const quick = name === "psoriasis" ? 0.42 : water ? 0.3 : 0.07, u = (t * quick + ((i * 7) % 20) / 20) % 1, x = water ? CRACKS[i % 4] + 0.07 * Math.sin(i * 5 + u * 6) : (name === "normal" ? -4.6 + i * 0.485 : -2.5 + i * 0.29);
          const deep = name === "psoriasis" ? 0.95 : 0.55, y = surface(x) + (water ? -0.35 + 1.5 * u : deep * (u - 1)), size = (water ? 0.07 : 0.05) * Math.min(1, u * 8, (1 - u) * (water ? 3 : 8));
          spot.position.copy(v(x, y, 3.05)); spot.scale.set(size * S, size * S * (water ? 1.35 : 1 - 0.5 * u), size * S); spot.updateMatrix(); drops.setMatrixAt(i, spot.matrix);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf([camera.position, controls.target]); kept.forEach((t) => t.dispose()); tags.remove(); },
  };
}

export default function Skin3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 11.6, turn: 1.2, prepare: true });
  useEffect(() => { const el = host.current, hit = () => setLost(true); el?.addEventListener("lost", hit); return () => el?.removeEventListener("lost", hit); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a cut block of skin: ${SKIN[name][0]}`} />
      <div className="ex-chips">{Object.entries(SKIN).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{SKIN[name][0]}</strong><p>{SKIN[name][1]}</p></div>
      <p className="ex-note">A drawing to explain, not this patient&apos;s skin. The layers, germs and fungus are drawn much larger than they are. Redness can look brown, purple or grey on darker skin. Drag to turn it.</p>
    </div>
  );
}
