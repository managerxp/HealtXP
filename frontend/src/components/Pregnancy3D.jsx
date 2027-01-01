// The baby in the womb, week by week, and how it can lie near the end. The womb is cut open from side to side and seen from the front.
// The babies come from blender/make_pregnancy.py, the placenta from blender/make_real_parts.py. The womb, the waters and the cord are made here.
import React, { useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/pregnancy.glb?url";
import placentaUrl from "../assets/models/placenta.glb?url";
import { glass, grained, pbr, still, useStage } from "./stage3d";
import { LIE, babyStage } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, lerp } = THREE.MathUtils;
const spot = (a, b) => { const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return n - Math.floor(n); };
const noise = (a, b) => { const i = Math.floor(a), j = Math.floor(b), x = smoothstep(a - i, 0, 1), y = smoothstep(b - j, 0, 1); return lerp(lerp(spot(i, j), spot(i + 1, j), x), lerp(spot(i, j + 1), spot(i + 1, j + 1), x), y); };

// ---- the womb. shape = { thick: the wall, high, wide: the room inside }
const BODY = 60, NECK = 16, AROUND = 72, DEEP = 22, NARROW = 0.045; // steps down the body, down the neck, around, through the wall; half the canal
const ring = (wide, a) => wide * Math.max(0, Math.sin(a)) ** 0.92 * (1 - 0.3 * smoothstep(a, 1.5, Math.PI)); // egg shaped, narrow end down
const inside = (s, a) => [Math.max(a > 2 ? NARROW : 0, ring(s.wide, a)), s.high * Math.cos(a)]; // a = 0 at the top, PI at the way out
function outline(s) { // pairs of points, inner and outer, from the top to the end of the neck
  const list = [];
  for (let i = 0; i <= BODY; i += 1) {
    const a = (i / BODY) * Math.PI, low = smoothstep(a, 1.7, Math.PI), r = ring(s.wide + s.thick, a), [x, y] = inside(s, a);
    list.push([x, y, lerp(r, (r + 0.58 + Math.hypot(r - 0.58, 0.5)) / 2, low), lerp((s.high + s.thick) * Math.cos(a), y, low)]);
  }
  const wide = list[BODY][2];
  for (let i = 1; i <= NECK; i += 1) {
    const k = i / NECK, end = Math.max(0, (k - 0.66) / 0.34);
    list.push([NARROW + 0.03 * Math.sin(k * Math.PI), -s.high - 1.05 * k, lerp(wide, 0.5, Math.sqrt(k)) * Math.sqrt(Math.max(0.03, 1 - end * end * 0.97)), -s.high - 1.05 * k]);
  }
  return list;
}
const sheet = (rows, columns) => {
  const g = new THREE.BufferGeometry(), index = [];
  for (let i = 0; i < rows - 1; i += 1) for (let j = 0; j < columns - 1; j += 1) { const a = i * columns + j, b = a + columns; index.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rows * columns * 3), 3));
  g.setIndex(index);
  return g;
};
const ROWS = BODY + NECK + 1;
function paintCut(g) { // the cut wall: a pink lining, red muscle in strands, a thin pale skin outside
  const colour = new Float32Array(ROWS * DEEP * 3), c = new THREE.Color(), lining = new THREE.Color("#e59a94"), muscle = new THREE.Color("#a8433c"), dark = new THREE.Color("#7d2a29"), skin = new THREE.Color("#e8b7a6");
  for (let i = 0; i < ROWS; i += 1) for (let j = 0; j < DEEP; j += 1) {
    const f = j / (DEEP - 1);
    c.copy(muscle).lerp(dark, 0.75 * noise(f * 9 + 0.6 * noise(i / 6, 7), i / 9) + 0.3 * noise(f * 20, i / 4));
    c.lerp(lining, 1 - smoothstep(f, 0.04, 0.2)).lerp(skin, smoothstep(f, 0.93, 1));
    c.toArray(colour, (i * DEEP + j) * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colour, 3));
}
function shapeWomb(parts, s) {
  const list = outline(s), put = (g, fn) => { const p = g.attributes.position; fn(p); p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); };
  const half = (which, full = 1, small = 1) => (p) => list.forEach((q, i) => {
    for (let j = 0; j < AROUND; j += 1) { const t = (j / (AROUND - 1)) * Math.PI * full, r = q[which] * small; p.setXYZ(i * AROUND + j, r * Math.cos(t), q[which + 1] * small, -r * Math.sin(t) * 0.92); }
  });
  put(parts.lining.geometry, half(0)); put(parts.outer.geometry, half(2));
  put(parts.bag.geometry, (p) => list.forEach((_, i) => { const q = list[Math.min(i, BODY)]; for (let j = 0; j < AROUND; j += 1) { const t = (j / (AROUND - 1)) * Math.PI * 2; p.setXYZ(i * AROUND + j, q[0] * 0.975 * Math.cos(t), q[1] * 0.975, -q[0] * 0.975 * Math.sin(t) * 0.92); } }));
  parts.cuts.forEach((m, k) => put(m.geometry, (p) => list.forEach((q, i) => {
    for (let j = 0; j < DEEP; j += 1) { const f = j / (DEEP - 1); p.setXYZ(i * DEEP + j, lerp(q[0], q[2], f) * (k ? -1 : 1), lerp(q[1], q[3], f), 0.012 * Math.sin(i * 1.7 + j * 2.3)); }
  })));
}

// ---- the placenta, laid on the inner wall around one direction
function layPlacenta(mesh, flat, s, toward, size) {
  const p = mesh.geometry.attributes.position, mid = toward.clone().normalize(), right = new THREE.Vector3().crossVectors(v(0, 1, 0.3), mid).normalize(), up = new THREE.Vector3().crossVectors(mid, right), d = v(0, 0), R = (s.high + s.wide) / 2;
  for (let i = 0; i < p.count; i += 1) {
    const y = flat.getY(i) * size, z = flat.getZ(i) * size, l = Math.hypot(y, z), a = l / R, k = l ? Math.sin(a) / l : 0;
    d.copy(mid).multiplyScalar(Math.cos(a)).addScaledVector(up, y * k).addScaledVector(right, -z * k);
    onWall(s, d, d).multiplyScalar(0.985 - ((flat.deep - flat.getX(i)) * (0.55 + 0.35 * size)) / R);
    p.setXYZ(i, d.x, d.y, d.z);
  }
  p.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
}
function onWall(s, dir, out) { // the point of the inner wall in that direction from the middle
  const flat = Math.hypot(dir.x, dir.z / 0.92), a = Math.atan2(flat / s.wide, dir.y / s.high), [r, y] = inside(s, a);
  return out.set((dir.x / (flat || 1)) * r, y, (dir.z / (flat || 1)) * r);
}

// ---- the cord: one vein and two arteries twisted in pale jelly
const ALONG = 120, RING = 12;
function makeCord() {
  const g = sheet(ALONG + 1, RING + 1), colour = [], jelly = new THREE.Color("#c9958c"), vein = new THREE.Color("#4a3a78"), artery = new THREE.Color("#a3202c"), c = new THREE.Color();
  for (let i = 0; i <= ALONG; i += 1) for (let j = 0; j <= RING; j += 1) { const k = ((j / RING) * 3) % 3, near = Math.cos((k - Math.round(k)) * Math.PI) ** 2; c.copy(jelly).lerp(Math.round(k) % 3 ? artery : vein, near * 0.62); colour.push(c.r, c.g, c.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  return g;
}
const at = v(0, 0), dir = v(0, 0), side = v(0, 0), over = v(0, 0), out = v(0, 0);
function layCord(g, curve, thick, turns) {
  const p = g.attributes.position, n = g.attributes.normal;
  const way = curve.getPoints(ALONG);
  side.set(0, 0, 1);
  for (let i = 0; i <= ALONG; i += 1) {
    const t = i / ALONG; at.copy(way[i]); dir.subVectors(way[Math.min(i + 1, ALONG)], way[Math.max(i - 1, 0)]).normalize();
    over.crossVectors(side, dir).normalize(); side.crossVectors(dir, over).normalize(); // carried along, so it never flips
    for (let j = 0; j <= RING; j += 1) {
      const a = (j / RING) * Math.PI * 2, lobe = 1 + 0.16 * Math.cos(a * 3), spin = a + t * turns * Math.PI * 2, k = i * (RING + 1) + j;
      out.copy(side).multiplyScalar(Math.cos(spin)).addScaledVector(over, Math.sin(spin));
      n.setXYZ(k, out.x, out.y, out.z); out.multiplyScalar(thick * lobe).add(at); p.setXYZ(k, out.x, out.y, out.z);
    }
  }
  p.needsUpdate = n.needsUpdate = true;
}

// ---- what each week and each way of lying looks like
const by = (week, table) => { const i = Math.max(1, table.findIndex(([w]) => w >= week)), [a, x] = table[i - 1], [b, y] = table[i]; return lerp(x, y, THREE.MathUtils.clamp((week - a) / (b - a), 0, 1)); };
const SIZE = [[4, 0.28], [7, 0.5], [8, 0.62], [12, 1.02], [20, 1.55], [28, 1.84], [40, 2.05]];
const NAVEL = { w6: v(-0.09, -0.43, 0.24), w10: v(0.09, -0.52), w24: v(0.2, -0.35), w36: v(-0.24, -0.25) };
const turned = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const LIES = { up: turned(0, Math.PI, 0.1), slant: turned(0, Math.PI, 0.75), tilt: turned(0, Math.PI, 0.4), down: turned(0, 0, Math.PI + 0.1), across: turned(0, Math.PI, Math.PI / 2) };
const UPPER = v(0.8, 0.5, -0.42), LOW = v(0.16, -1, -0.2);

function look({ week, lie }) {
  const w = lie === "week" ? week : 36, late = smoothstep(w, 6, 30), across = lie === "across";
  return {
    w, size: by(w, SIZE) * (across ? 0.93 : 1), lie: lie === "breech" ? LIES.up : across ? LIES.across : lie === "low" || w >= 32 ? LIES.down : w < 18 ? LIES.up : w < 28 ? LIES.slant : LIES.tilt,
    thick: lerp(0.78, 0.3, late), high: across ? 2.3 : lerp(2.05, 2.55, late), wide: across ? 2.35 : lerp(1.65, 2.05, late), disc: lerp(0.42, 0.95, smoothstep(w, 6, 26)), low: lie === "low" ? 1 : 0, x: across ? -0.02 : lie === "week" && w >= 18 && w < 28 ? 0.02 : lerp(-0.1, -0.2, late), y: lie === "low" ? 0.24 : w >= 32 && lie === "week" ? -0.12 : 0.05,
  };
}

function build(world, camera, controls, host) {
  controls.target.set(0, -0.35, 0);
  const womb = new THREE.Group(); world.add(womb);
  const wet = { roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.3, side: THREE.DoubleSide };
  const parts = {
    lining: new THREE.Mesh(sheet(ROWS, AROUND), grained(pbr({ ...wet, color: "#a8423f", roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.55 }), 3.2, 0.05)),
    outer: new THREE.Mesh(sheet(ROWS, AROUND), pbr({ ...wet, color: "#c77d72" })),
    bag: new THREE.Mesh(sheet(ROWS, AROUND), glass("#9fc4d2")),
    cuts: [0, 1].map(() => { const g = sheet(ROWS, DEEP); paintCut(g); return new THREE.Mesh(g, grained(pbr({ ...wet, color: "#fff", vertexColors: true }), 16, 0.018)); }),
  };
  parts.bag.renderOrder = 5;
  womb.add(parts.lining, parts.outer, parts.bag, ...parts.cuts);

  const skin = pbr({ color: "#cf8062", roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ff9a80"), vertexColors: true, emissive: "#6b1a0c", emissiveIntensity: 0.28 /* light glowing through the skin */ });
  const baby = new THREE.Group(), cord = new THREE.Mesh(makeCord(), pbr({ color: "#fff", roughness: 0.45, clearcoat: 0.45, vertexColors: true }));
  cord.frustumCulled = false; womb.add(baby, cord); cord.visible = false;
  const meshes = {}, placenta = [], now = { ...look({ week: 20, lie: "week" }) }, navel = v(0, 0), root = v(0, 0), from = v(0, 0), ahead = v(0, 0), mid = v(0, 0), toward = v(0, 0);
  const points = [0, 1, 2, 3, 4, 5].map(() => v(0, 0)), curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  let want = null, shown = null, ready = false, dirty = true, gone = false, turn = 0;

  const lost = () => !gone && host.dispatchEvent(new Event("lost")), loader = new GLTFLoader();
  const meshesOf = (file) => { const list = []; file.scene.traverse((o) => o.isMesh && list.push(o)); return list; };
  Promise.all([loader.loadAsync(modelUrl), loader.loadAsync(placentaUrl)]).then(([babies, disc]) => {
    if (gone) return;
    const g = Object.fromEntries(meshesOf(babies).map((o) => [o.name, o.geometry]));
    const grown = g.w24; // one body that grows from the 10 week shape to the 24 week one
    grown.morphAttributes.position = [g.w10.attributes.position]; grown.morphAttributes.normal = [g.w10.attributes.normal];
    for (const [name, geometry] of [["w6", g.w6], ["w24", grown], ["w36", g.w36]]) { const m = new THREE.Mesh(geometry, skin); m.visible = false; meshes[name] = m; baby.add(m); }
    for (const o of meshesOf(disc)) {
      const flat = o.geometry.attributes.position.clone(), m = new THREE.Mesh(o.geometry, o.name === "placenta" ? grained(pbr({ color: "#8c2c38", roughness: 0.45, side: THREE.DoubleSide }), 9, 0.03) : pbr({ color: "#7c4a78", roughness: 0.35 }));
      placenta.push([m, flat]); womb.add(m);
    }
    const deep = Math.max(...placenta.map(([, f]) => { let x = -9; for (let i = 0; i < f.count; i += 1) x = Math.max(x, f.getX(i)); return x; }));
    for (const [, f] of placenta) f.deep = deep;
    ready = true; if (want) show();
  }).catch(lost);

  const show = () => {
    const to = look(want), first = !shown, quick = still() || first;
    gsap.killTweensOf(now);
    const { lie, ...numbers } = to;
    const q0 = baby.quaternion.clone();
    gsap.killTweensOf(baby);
    if (quick) { Object.assign(now, numbers); baby.quaternion.copy(lie); dirty = true; }
    else {
      gsap.to(now, { ...numbers, duration: 1.3, ease: "power2.inOut", onUpdate: () => { dirty = true; } });
      gsap.to(baby, { duration: 1.5, ease: "power2.inOut", onUpdate() { baby.quaternion.slerpQuaternions(q0, lie, this.ratio); } });
    }
    shown = want;
  };
  const pick = () => { // the sculpture for this age
    const id = now.w < 7.5 ? "w6" : now.w < 28 ? "w24" : "w36", young = THREE.MathUtils.clamp((24 - now.w) / 14, 0, 1);
    for (const [name, m] of Object.entries(meshes)) m.visible = name === id;
    if (id === "w24") { meshes.w24.morphTargetInfluences[0] = young; navel.lerpVectors(NAVEL.w24, NAVEL.w10, young); } else navel.copy(NAVEL[id]);
    skin.color.set("#cf8062").lerp(mix, 0.75 * (1 - smoothstep(now.w, 6, 26)));
  };
  const mix = new THREE.Color("#d9705f");

  const tags = labels(host, camera, () => (ready && shown ? [
    { text: "Baby", side: -1, at: ahead.copy(baby.position).add(from.set(-0.3 * now.size, 0.35 * now.size, 0.4)) },
    { text: "Womb wall", side: -1, at: v(-now.wide * 0.93 - now.thick * 0.6, now.high * 0.38) },
    { text: "Cord", side: 1, at: curve.getPoint(0.55, mid).clone() },
    { text: now.low > 0.5 ? "Placenta, too low" : "Placenta", side: 1, at: root.clone(), hot: now.low > 0.5 },
    { text: "Waters", side: -1, at: v(-now.wide * 0.62, -now.high * 0.62, 0.2) },
    { text: "Neck of womb", side: 1, at: v(0.3, -now.high - 0.5) },
  ] : []));
  return {
    set(x) { want = x; if (ready) show(); },
    frame(t) {
      if (!ready || !shown) return;
      pick();
      turn += 1;
      if (dirty && (turn % 3 === 0 || !gsap.isTweening(now))) { // reshaping is heavy, so a third as often while it changes
        dirty = false; shapeWomb(parts, now);
        toward.copy(UPPER).lerp(LOW, now.low).normalize();
        for (const [m, flat] of placenta) layPlacenta(m, flat, now, toward, now.disc);
      }
      const calm = still() ? 0 : 1;
      baby.scale.setScalar(now.size);
      baby.position.set(now.x + calm * Math.sin(t * 0.5) * 0.03, now.y + calm * Math.sin(t * 0.8) * 0.045, 0.1);
      baby.updateMatrixWorld();
      // the cord leaves the belly, hangs in a loop and ends in the middle of the placenta
      onWall(now, toward, root).multiplyScalar(0.86);
      from.copy(navel).applyMatrix4(baby.matrix); ahead.set(-1, 0, 0).applyQuaternion(baby.quaternion);
      const s = now.size;
      points[0].copy(from).addScaledVector(ahead, -0.06 * s); points[1].copy(from).addScaledVector(ahead, 0.24 * s).add(mid.set(0, 0, 0.12 * s));
      points[5].copy(root); points[4].copy(root).multiplyScalar(0.84).add(mid.set(0, -0.1, 0.14));
      points[2].lerpVectors(points[1], points[4], 0.3).add(mid.set(0.1 + now.low * 0.55, -0.35 * s, 0.35 * s)); points[3].lerpVectors(points[1], points[4], 0.7).add(mid.set(0.12 + now.low * 0.6, -0.3 * s * (1 - now.low), 0.38 * s));
      layCord(cord.geometry, curve, 0.035 + 0.045 * s, 5 + 3 * s); cord.visible = true;
      tags.update();
    },
    stop() { gone = true; tags.remove(); gsap.killTweensOf(now); gsap.killTweensOf(baby); },
  };
}

const CHIPS = { week: "Week by week", ...Object.fromEntries(Object.entries(LIE).map(([k, [title]]) => [k, title])) };

export default function Pregnancy3D({ start }) {
  const now = Number.isFinite(start) ? Math.round(gsap.utils.clamp(4, 40, start)) : 20;
  const [week, setWeek] = useState(now), [lie, setLie] = useState("week"), [lost, setLost] = useState(false), byWeek = lie === "week";
  const { host, failed } = useStage(build, React.useMemo(() => ({ week, lie }), [week, lie]), { distance: 12.7, prepare: true });
  React.useEffect(() => { const el = host.current, on = () => setLost(true); el?.addEventListener("lost", on); return () => el?.removeEventListener("lost", on); }, [host]);
  const [, stage, size, happening] = babyStage(week), [title, text] = byWeek ? [stage, happening] : LIE[lie];
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={byWeek ? `3D picture of a baby in the womb at week ${week}` : `3D picture of a baby in the womb: ${title}`} />
      <div className="ex-chips" role="group" aria-label="What to show">
        {Object.entries(CHIPS).map(([k, name]) => <button key={k} type="button" aria-pressed={lie === k} onClick={() => setLie(k)}>{name}</button>)}
      </div>
      {byWeek && (
        <label className="ex-slider">Week {week}
          <input type="range" min="4" max="40" value={week} onChange={(e) => setWeek(Number(e.target.value))} />
        </label>
      )}
      {byWeek && Number.isFinite(start) && week !== now && <div className="ex-chips"><button type="button" onClick={() => setWeek(now)}>Back to this patient's week ({now})</button></div>}
      <div aria-live="polite" className="ex-text"><strong>{title}</strong> {byWeek && <span>({size})</span>}<p>{text}</p></div>
      <p className="ex-note">A picture to explain, not this patient's scan. Sizes and timings are typical ones and vary; the early weeks are shown much larger than life. Drag to turn it. Babies: artists' sculptures by aellis43, rodrigogelmi and joekarava on Sketchfab (CC BY 4.0), changed. Placenta: HuBMAP Human Reference Atlas (CC BY 4.0), simplified.</p>
    </div>
  );
}
