// A child's lungs, one whole and one cut open, and beside them one of the smallest airways much enlarged.
// Shapes: blender/lungs_prep.py and make_lungs.py. The lungs are in millimetres, the enlarged airway in its own units.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/lungs/lungs.glb?url";
import wellUrl from "../assets/models/lungs/cut-well.webp";
import wellBumps from "../assets/models/lungs/cutn-well.webp";
import illUrl from "../assets/models/lungs/cut-ill.webp";
import illBumps from "../assets/models/lungs/cutn-ill.webp";
import { grained, pbr, still, useStage } from "./stage3d";
import { LUNGS } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const S = 0.03, B = 0.62, { smoothstep } = THREE.MathUtils;
const lung = (x, y, z) => new THREE.Vector3(2.7 + x * S, (y - 492) * S, (z + 85) * S), big = (x, y, z = 0) => new THREE.Vector3(-3.9 + x * B, 0.25 + y * B, z * B);
const front = (y) => -84 - 24 * (1 - smoothstep(y, 440, 500)); // the same as in lungs_prep.py
// where the camera looks and from how far, on a wide screen and on a phone
const SHOW = {
  normal: { at: [-0.5, 0, 0], far: 13.2, phone: [2.7, 0, 0], near: 12 },
  asthma: { at: [-2.7, 0.3, 0], far: 11.2, phone: [-3.75, 0.1, 0], near: 9.6 },
  bronchiolitis: { at: [-2.7, 0.3, 0], far: 11.2, phone: [-3.75, 0.1, 0], near: 9.6 },
  pneumonia: { at: [-1.4, -0.5, 0], far: 11.8, phone: [-3.75, 0, 0], near: 9.6 },
  stuck: { at: [2.1, 0.7, 0], far: 7.4, phone: [1.9, 0.6, 0], near: 7.2 },
};
const TYPE = { normal: "N", pneumonia: "N", stuck: "N", asthma: "A", bronchiolitis: "V" };
const SMALL = /^(wall|muscle|slime|sacs|fluid|blue|red|germs)/, LIVELY = ["sacs", "fluid", "germs"];
const GLOSS = { wall: 0.3, slime: 0.15, fluid: 0.15, lung: 0.46, sacs: 0.32, nut: 0.6, muscle: 0.5 };
const IN = new THREE.CatmullRomCurve3([[1.9, 4.6], [1.2, 3.2], [0.45, 1.9], [0.05, 0.7], [-0.1, -0.35], [0.05, -1.6], [0.35, -2.7]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
const WIND = { left: [[-9, 622, -22], [-9, 580, -46], [-8, 540, -72], [4, 520, -86], [24, 508, -90], [44, 497, -96]], right: [[-9, 622, -22], [-9, 580, -46], [-9, 540, -72], [-16, 524, -84], [-24, 514, -87]] };

function build(world, camera, controls, host) {
  const calm = still(), whole = new THREE.Group(), small = new THREE.Group(), parts = {}, loader = new THREE.TextureLoader();
  let name = "normal", gone = false, first = true, pace = 1;
  world.add(whole, small); world.environmentIntensity = 0.48;
  whole.position.copy(lung(0, 0, 0)); whole.scale.setScalar(S); small.position.copy(big(0, 0)); small.scale.setScalar(B);
  controls.enableZoom = true; controls.minDistance = 4; controls.maxDistance = 17; controls.minAzimuthAngle = -0.75; controls.maxAzimuthAngle = 0.75; controls.minPolarAngle = 0.95; controls.maxPolarAngle = 1.9;
  const sun = world.children.find((x) => x.isDirectionalLight); sun.intensity = 1.35; sun.position.set(-4, 6, 8);
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(7, 3, -3); world.add(rim);

  // the cut face: a painted sheet on the cut, just in front of it
  const sheet = new THREE.PlaneGeometry(128, 220, 2, 60).translate(-70, 482, 0), p = sheet.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, front(p.getY(i)) + 0.35);
  sheet.computeVertexNormals();
  const picture = (url, colour) => { const t = loader.load(url); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const well = [picture(wellUrl, true), picture(wellBumps)], ill = [picture(illUrl, true), picture(illBumps)];
  const face = new THREE.Mesh(sheet, pbr({ map: well[0], normalMap: well[1], alphaTest: 0.5, alphaToCoverage: true, roughness: 0.5, clearcoat: 0.25 })); face.visible = false; whole.add(face);

  const bead = (n, r, colour) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.92 }), n); m.frustumCulled = false; m.visible = false; return m; };
  const air = bead(30, 0.055, "#bfeeff"), wind = bead(26, 1.5, "#bfeeff"); small.add(air); whole.add(wind); air.renderOrder = wind.renderOrder = 4;
  const ways = Object.values(WIND).map((l) => new THREE.CatmullRomCurve3(l.map((q) => new THREE.Vector3(...q))));

  // the ring that marks the place shown enlarged, and the two lines that lead to it
  const mark = new THREE.Group(), pale = new THREE.MeshBasicMaterial({ color: "#d9f2f7", transparent: true, opacity: 0.75 }); world.add(mark);
  const where = lung(-97, 447, front(447) + 6), ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 8, 48), pale); ring.position.copy(where); mark.add(ring);
  for (const [a, b] of [[[0, 0.26], [1.75, 2.6]], [[0, -0.26], [1.9, -4]]]) { // thin bars from the ring to the enlarged airway
    const from = where.clone().add(new THREE.Vector3(a[0] - 0.02, a[1], 0)), to = big(b[0], b[1], 0.2), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, from.distanceTo(to), 6), pale);
    bar.position.copy(from).lerp(to, 0.5); bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); mark.add(bar);
  }
  mark.visible = false;

  const clear = (m, yes) => { if (m.transparent === yes) return; m.transparent = yes; m.opacity = yes ? 0.3 : 1; m.depthWrite = !yes; m.forceSinglePass = true; m.needsUpdate = true; };
  const dress = () => {
    if (!parts.sacs) return;
    for (const [key, o] of Object.entries(parts)) if (/^(wall|muscle|slime)/.test(key)) o.visible = key.endsWith(TYPE[name]);
    parts.fluid.visible = parts.germs.visible = name === "pneumonia"; parts.twigs.visible = parts.arteries.visible = parts.veins.visible = name !== "pneumonia"; // they would hide the infected part
    parts.nut.visible = wind.visible = name === "stuck";
    small.visible = mark.visible = name !== "stuck"; air.visible = true; face.visible = true;
    const [a, b] = name === "pneumonia" ? ill : well; face.material.map = a; face.material.normalMap = b;
    for (const key of ["pipe", "pipeR", "rings", "ringsR"]) clear(parts[key].material, name === "stuck");
  };
  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const found = []; file.scene.traverse((o) => o.isMesh && found.push(o)); const looks = {};
    for (const o of found) {
      const kind = /^(pipe|rings)/.test(o.name) ? o.name : o.name.replace(/(LU|LL|RU|RM|RL|N|A|V)$/, "");
      looks[kind] ||= pbr({ vertexColors: true, roughness: GLOSS[kind] ?? 0.42, clearcoat: GLOSS[kind] ? 0.7 : 0.35, side: /^(pipe|branches)/.test(kind) ? THREE.DoubleSide : THREE.FrontSide, ...(kind === "fluid" || kind === "slime" ? { transparent: true, opacity: 0.88 } : {}) });
      o.material = looks[kind]; parts[o.name] = o; (SMALL.test(o.name) ? small : whole).add(o);
    }
    grained(looks.lung, 0.9, 0.0035); grained(looks.sacs, 9, 0.003); grained(looks.wall, 7, 0.006);
    dress();
  }, undefined, () => !gone && host.dispatchEvent(new Event("lost")));

  const t_ = (text, side, at, hot) => ({ text, side, at, hot });
  const pipe = t_("Windpipe", 1, lung(-4, 590, -32)), sac = t_("Air sacs", -1, big(-1.9, -2.6, 1)), tiny = t_("Tiny airway", -1, big(0.6, 3.2, 0.7)), slime = t_("Mucus", 1, big(0.35, 1.3, 0.15), true);
  const NAMED = {
    normal: [pipe, t_("Left lung", 1, lung(62, 520, -30)), t_("Right lung", 1, lung(-52, 555, -80)), t_("Airways", 1, lung(-60, 490, -62)), tiny, sac, t_("Blood vessel", -1, big(-1.2, 0.1, -0.1))],
    asthma: [t_("Tight muscle", -1, big(0.75, 3.7, 0.6), true), t_("Swollen lining", -1, big(-0.35, 1.2, 0.1), true), slime, sac],
    bronchiolitis: [t_("Swollen lining", -1, big(-0.35, 1.2, 0.1), true), { ...slime, text: "Thick mucus" }, t_("Loose muscle", -1, big(0.75, 3.7, 0.8)), sac],
    pneumonia: [t_("Infected part", 1, lung(-80, 425, front(425) + 2), true), t_("Fluid and germs", -1, big(0.4, -3.4, 0.15), true), t_("Clear airway", -1, big(0.1, 1.6, 0)), pipe],
    stuck: [t_("Peanut", -1, lung(-28, 509, -81), true), t_("Right airway", -1, lung(-18, 522, -80)), t_("Left airway", 1, lung(28, 508, -86)), pipe],
  };
  const phone = () => camera.aspect < 1.25, tags = labels(host, camera, () => (parts.sacs ? NAMED[name] : [])), spot = new THREE.Object3D(); let was = null;
  const look = (quick) => {
    const s = SHOW[name], to = new THREE.Vector3(...(phone() ? s.phone : s.at)), far = phone() ? s.near : s.far, o = { duration: quick || calm ? 0 : 1.2, ease: "power3.inOut", overwrite: true }; was = phone();
    gsap.to(controls.target, { x: to.x, y: to.y, z: to.z, ...o }); gsap.to(camera.position, { x: to.x - far * 0.1, y: to.y + far * 0.12, z: to.z + far * 0.987, ...o });
  };
  return {
    set(next) { name = next; dress(); look(first); first = false; },
    frame(now) {
      if (was !== phone()) look(true); // the screen was turned
      const t = calm ? 0.9 : now; pace += ((name === "normal" || name === "stuck" ? 1 : name === "asthma" ? 1.15 : 1.5) - pace) * (calm ? 1 : 0.02);
      const breath = 0.5 - 0.5 * Math.cos(t * 1.9), deep = { asthma: 0.35, bronchiolitis: 0.45, pneumonia: 0.75 }[name] || 1;
      const s = S * (1 + 0.022 * breath * deep); whole.scale.set(s, S * (1 + 0.03 * breath * deep), s); whole.position.set(2.7, -492 * S - 0.03 * breath * deep * 560 * S, 85 * s);
      for (const key of LIVELY) if (parts[key]) { const k = 1 + 0.05 * breath * deep; parts[key].scale.setScalar(k); parts[key].position.set(0.1 * (k - 1), 0.35 * (k - 1), 0); }
      if (parts.sacs && small.visible) {
        const room = { A: 0.2, V: 0.3, N: 0.52 }[TYPE[name]], many = { A: 11, V: 13, N: 30 }[TYPE[name]];
        for (let i = 0; i < 30; i += 1) {
          const u = (1 + i / 30 + 0.16 * breath * deep * pace + 0.02 * Math.sin(i * 7 + t)) % 1, r = room * (1 - 0.38 * Math.min(1, u / 0.72)) * 0.75 * ((i * 37) % 10) / 10;
          IN.getPointAt(u, spot.position); spot.position.x += r * Math.cos(i * 2.4); spot.position.y += 0.3 * r * Math.sin(i * 2.4); spot.position.z += 0.12 + 0.35 * r; spot.scale.setScalar(i % Math.round(30 / many) ? 0.001 : Math.min(1, u * 9, (1 - u) * 9)); spot.updateMatrix(); air.setMatrixAt(i, spot.matrix);
        }
        air.instanceMatrix.needsUpdate = true;
      }
      if (wind.visible) {
        for (let i = 0; i < 26; i += 1) {
          const stop = i % 3 === 0, u = (t * 0.22 + i / 26) % 1; ways[stop ? 1 : 0].getPointAt(stop ? 0.95 * u : u, spot.position); spot.position.x += 3.4 * Math.cos(i * 2.4) * (stop ? 1 : 1 - 0.4 * u); spot.position.z += 3 * Math.sin(i * 2.4);
          spot.scale.setScalar(Math.max(0.001, Math.min(1, u * 8, (1 - u) * (stop ? 12 : 8)))); spot.updateMatrix(); wind.setMatrixAt(i, spot.matrix);
        }
        wind.instanceMatrix.needsUpdate = true;
      }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf([camera.position, controls.target]); [...well, ...ill].forEach((x) => x.dispose()); tags.remove(); },
  };
}

export default function Lungs3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 13.2, turn: 0.75, prepare: true });
  useEffect(() => { const el = host.current, hit = () => setLost(true); el?.addEventListener("lost", hit); return () => el?.removeEventListener("lost", hit); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a child's lungs: ${LUNGS[name][0]}`} />
      <div className="ex-chips">{Object.entries(LUNGS).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{LUNGS[name][0]}</strong><p>{LUNGS[name][1]}</p><p>Go to hospital at once if a child is struggling to breathe, has blue lips, cannot drink, or is very hard to wake.</p></div>
      <p className="ex-note">A model to explain, not this child&apos;s lungs. The tiny airway is drawn many times larger than it is. Drag to turn it. Lobes, windpipe and large airways: Human Reference Atlas (CC BY 4.0), adapted from an adult scan; the rest is drawn.</p>
    </div>
  );
}
