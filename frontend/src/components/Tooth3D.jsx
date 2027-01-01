// What can go wrong with a tooth and its gum: a real lower molar cut open between its neighbours.
// Shapes: blender/make_treatment.py (problems.glb). 1 unit is about 4.8 mm; the neck of the middle tooth is at 0.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/teeth.glb?url";
import { grained, pbr, still, useStage } from "./stage3d";
import { TOOTH } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0.1) => new THREE.Vector3(x, y, z);
// [the parts that are shown with the two neighbours, where the camera looks: across, up, distance]
const SHOW = {
  normal: [["gum", "bone", "enamel", "dentine", "nerve"], [0.2, -0.65, 11]],
  early: [["gum", "bone", "enamelEarly", "dentine", "nerve"], [0, 0.1, 8]],
  deep: [["gum", "bone", "enamelDeep", "dentineDeep", "nerve"], [0, -0.1, 8.6]],
  infected: [["gum", "boneHole", "enamelDeep", "dentineDeep", "nerveDead", "pus"], [0, -1, 10]],
  gums: [["gumSore", "boneLow", "enamel", "dentine", "nerve", "tartar"], [0.1, -0.5, 9.6]],
  worn: [["gumBack", "boneBack", "enamel", "dentine", "nerve"], [0.1, -0.5, 9.6]],
  crack: [["gum", "bone", "enamelCrack", "dentineCrack", "nerve"], [0.1, 0.2, 8]],
};
const LOOK = {
  tooth: { roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08, ior: 1.6 }, dentine: { roughness: 0.5, clearcoat: 0.15 }, bone: { roughness: 0.75, clearcoat: 0 },
  gum: { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color("#ff9d95"), sheenRoughness: 0.5 },
  nerve: { roughness: 0.35, emissive: "#ff2a1a", emissiveIntensity: 0 }, strand: { roughness: 0.4 }, tartar: { roughness: 0.85, clearcoat: 0 }, pus: { roughness: 0.25, clearcoat: 1 },
};
const lookOf = (name) => Object.keys(LOOK).find((k) => name.startsWith(k)) || "tooth";
const COLD = [[v(1.75, -0.35, 0.25), v(1.05, -0.5, 0.05), v(0.5, -0.45, 0.05)], [v(-1.75, -0.35, 0.25), v(-1.05, -0.5, 0.05), v(-0.5, -0.45, 0.05)]].map((p) => new THREE.CatmullRomCurve3(p));

function build(world, camera, controls, host) {
  let name = "normal", gone = false, first = true; const parts = {};
  world.environmentIntensity = 0.45; controls.enableZoom = true; controls.minDistance = 5; controls.maxDistance = 16;
  const sun = world.children.find((x) => x.isDirectionalLight); sun.intensity = 1.35;
  const cold = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 14, 10), pbr({ color: "#9fe3ff", emissive: "#2f9fd0", emissiveIntensity: 0.7, roughness: 0.1 }), 18), spot = new THREE.Object3D(); cold.frustumCulled = false; world.add(cold);
  const dress = () => { for (const [k, m] of Object.entries(parts)) m.visible = k === "neighbours" || SHOW[name][0].includes(k.startsWith("strand") ? "nerve" : k); };
  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const looks = {}, found = []; file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) {
      const look = lookOf(o.name);
      if (!looks[look]) { looks[look] = pbr({ vertexColors: true, side: THREE.DoubleSide, ...LOOK[look] }); if (look === "gum") grained(looks[look], 9, 0.012); if (look === "bone" || look === "tartar") grained(looks[look], 7, 0.01); }
      o.material = o.name === "nerveDead" ? looks.dentine ||= pbr({ vertexColors: true, side: THREE.DoubleSide, ...LOOK.dentine }) : looks[look];
      parts[o.name] = o; world.add(o);
    }
    dress();
  }, undefined, () => !gone && host.dispatchEvent(new Event("lost")));

  const tag = (text, side, x, y, hot) => ({ text, side, at: v(x, y), hot });
  const gum = tag("Gum", -1, -1.7, -0.3), bone = tag("Jaw bone", -1, -1.4, -2.9), enamel = tag("Enamel", 1, 1.05, 0.9), dentine = tag("Dentine", 1, 0.95, -0.1), nerve = tag("Nerve", 1, 0.6, -1);
  const NAMED = {
    normal: [gum, bone, enamel, dentine, nerve],
    early: [tag("Small hole", -1, -0.62, 1.3, true), enamel, dentine, nerve],
    deep: [tag("Decay", -1, -0.68, 1.0, true), tag("Sore nerve", 1, 0.5, 0.1, true), enamel],
    infected: [tag("Decay", -1, -0.68, 1.0), tag("Dead nerve", 1, 0.6, -1), tag("Pus", -1, -0.5, -2.85, true)],
    gums: [tag("Tartar", -1, -1.28, -0.1, true), tag("Sore gum", 1, 2.1, -0.45, true), tag("Less bone", -1, -1.35, -1.5, true), nerve],
    worn: [tag("Cold", -1, -1.6, -0.36), tag("Low gum", -1, -1.75, -0.95, true), tag("Bare root", 1, 1.1, -0.4, true), nerve],
    crack: [tag("Crack", -1, 0.12, 1.0, true), enamel, nerve],
  };
  const tags = labels(host, camera, () => (parts.bone ? NAMED[name] : []));
  const sore = { early: 0, deep: 1, worn: 0.45, crack: 0.5 };
  return {
    set(next) {
      name = next; dress();
      const [x, y, far] = SHOW[name][1], o = { duration: first || still() ? 0 : 1.1, ease: "power3.inOut", overwrite: true }; first = false;
      gsap.to(controls.target, { x, y, z: 0, ...o }); gsap.to(camera.position, { x: x + far * 0.14, y: y + far * 0.13, z: far, ...o });
    },
    frame(now) {
      const t = still() ? 0.4 : now;
      if (parts.nerve) parts.nerve.material.emissiveIntensity = (sore[name] || 0) * (0.45 + 0.35 * Math.sin(t * 4));
      if (parts.pus) parts.pus.scale.setScalar(1 + (still() ? 0 : 0.03 * Math.sin(t * 3)));
      cold.visible = name === "worn" && !!parts.bone;
      if (cold.visible) { for (let i = 0; i < 18; i += 1) { const u = (i / 18 * 2 + t * 0.35) % 1; COLD[i % 2].getPointAt(u, spot.position); spot.scale.setScalar(Math.min(1, u * 6, (1 - u) * 6) + 0.001); spot.updateMatrix(); cold.setMatrixAt(i, spot.matrix); } cold.instanceMatrix.needsUpdate = true; }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf([camera.position, controls.target]); tags.remove(); },
  };
}

export default function Tooth3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 11, turn: 1, prepare: true });
  useEffect(() => { const el = host.current, on = () => setLost(true); el?.addEventListener("lost", on); return () => el?.removeEventListener("lost", on); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a tooth cut open: ${TOOTH[name][0]}`} />
      <div className="ex-chips">{Object.entries(TOOTH).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{TOOTH[name][0]}</strong><p>{TOOTH[name][1]}</p></div>
      <p className="ex-note">A model to explain, not this patient&apos;s tooth or X-ray. Drag to turn it. Teeth: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), adapted; the inside, the gum and the bone are drawn.</p>
    </div>
  );
}
