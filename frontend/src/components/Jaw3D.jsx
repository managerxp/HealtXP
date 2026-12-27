// A moving 3D picture of the adult mouth, built from shapes in code (no model files, so nothing to license).
// The patient's right is on the left of the screen, as in the flat chart.
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const WIDTH = [0.94, 0.72, 0.84, 0.76, 0.76, 1.14, 1.08, 0.96]; // by position from the middle
const kindOf = (p) => (p <= 2 ? "incisor" : p === 3 ? "canine" : p <= 5 ? "premolar" : "molar");
// height; half width at the neck and biting end; half depth at the neck and biting end (times the width); roundness
const SHAPE = {
  incisor: { h: 1.12, wn: 0.36, wt: 0.5, dn: 0.42, dt: 0.11, n: 2.8 },
  canine: { h: 1.14, wn: 0.38, wt: 0.47, dn: 0.52, dt: 0.2, n: 2.3 },
  premolar: { h: 0.92, wn: 0.39, wt: 0.5, dn: 0.54, dt: 0.5, n: 2.5 },
  molar: { h: 0.8, wn: 0.43, wt: 0.5, dn: 0.48, dt: 0.48, n: 3 },
};
// where the camera sits: the whole mouth from the front, or one arch from its biting side
const VIEWS = { both: [0, 4.5, 19], lower: [0, 14.8, 6], upper: [0, -14.8, 6] };

// point, outward direction and turn on the arch at a distance from the middle (side -1 = patient's right)
const curve = (x) => 7.2 - 0.34 * x * x;
function onArch(dist, side) {
  let x = 0, gone = 0;
  while (gone < dist) { const nx = x + 0.01; gone += Math.hypot(0.01, curve(nx) - curve(x)); x = nx; }
  const turn = Math.atan(side * 0.68 * x);
  return { x: side * x, z: curve(x) - 3.6, turn, out: [Math.sin(turn), Math.cos(turn)] };
}

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const bump = (v, at, width) => Math.exp(-(((v - at) / width) ** 2));

function mesh(pos, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// a surface from rings of points; each ring has the same number of points and closes on itself
function loft(rings, colour, closeTop) {
  const n = rings[0].length, pos = [], col = [], idx = [];
  const add = (p) => { pos.push(...p); const c = colour(p); col.push(c.r, c.g, c.b); };
  rings.forEach((r) => r.forEach(add));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  if (closeTop) {
    const last = rings.length - 1, top = pos.length / 3;
    add(closeTop);
    for (let j = 0; j < n; j++) idx.push(last * n + j, top, last * n + ((j + 1) % n));
  }
  return mesh(pos, col, idx);
}

// one crown: x along the arch, y towards the biting end, z towards the lips
function crownGeometry(kind, w) {
  const s = SHAPE[kind], N = 48, rings = [];
  const outline = (hw, hd, y, k, lift) => Array.from({ length: N }, (_, j) => {
    const a = (j / N) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
    const x = hw * k * Math.sign(c) * Math.abs(c) ** (2 / s.n), z = hd * k * Math.sign(d) * Math.abs(d) ** (2 / s.n);
    return [x, y + (lift ? lift(x / hw, z / hd, k) : 0), z];
  });
  const top = s.h - 0.14;
  for (let i = 0; i <= 14; i++) { // the sides, from under the gum to the shoulder, with a gentle belly
    const t = i / 14, ease = t * t * (3 - 2 * t), belly = 1 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.15));
    rings.push(outline((s.wn + (s.wt - s.wn) * ease) * w * belly, (s.dn + (s.dt - s.dn) * ease) * w * belly, -0.25 + (top + 0.25) * t, 1));
  }
  // the biting surface: cusps and grooves
  const surface = (nx, nz, k) => {
    const round = 0.14 * Math.sqrt(Math.max(0, 1 - k ** 4)), fade = 1 - k ** 8;
    if (kind === "molar") {
      const cusps = [-0.5, 0.5].reduce((a, cx) => a + bump(nx, cx, 0.34) * (bump(nz, -0.5, 0.34) + bump(nz, 0.5, 0.34)), 0);
      return round + fade * (0.15 * cusps - 0.07 * bump(nx, 0, 0.11) - 0.07 * bump(nz, 0, 0.11) - 0.05);
    }
    if (kind === "premolar") return round + fade * (0.19 * bump(nz, 0.5, 0.33) + 0.13 * bump(nz, -0.5, 0.33) - 0.08 * bump(nz, 0, 0.13)) * bump(nx, 0, 0.75);
    if (kind === "canine") return round * 0.5 + 0.3 * Math.max(0, 1 - Math.abs(nx)) ** 1.3 * (0.4 + 0.6 * fade);
    return round * 0.7;
  };
  const hw = s.wt * w, hd = s.dt * w;
  for (let i = 0; i <= 12; i++) rings.push(outline(hw, hd, top, 1 - (i / 13) ** 1.2, surface));
  // warmer at the neck, paler and a little see-through looking at the biting edge
  return loft(rings, ([x, y]) => {
    const t = (y + 0.05) / (s.h - 0.05), base = mix("#cfae78", "#efe6d0", t * 1.5);
    return kind === "incisor" || kind === "canine"
      ? base.lerp(new THREE.Color("#dfe6ea"), Math.max(0, t - 0.75) * 2.2)
      : base.lerp(new THREE.Color("#d9cba6"), bump(x, 0, 0.05) * bump(y, s.h - 0.06, 0.12));
  }, [0, top + surface(0, 0, 0), 0]);
}

// gums that rise between the teeth and dip around each neck
function gumGeometry(spans, total) {
  const rings = [], steps = 360;
  for (let i = 0; i <= steps; i++) {
    const d = -total + (2 * total * i) / steps, far = Math.abs(d), at = onArch(far, d < 0 ? -1 : 1);
    const span = spans.find((q) => far <= q.end) || spans[spans.length - 1];
    const phase = Math.min(1, Math.max(0, (far - span.start) / (span.end - span.start)));
    const margin = 0.06 + 0.24 * Math.abs(Math.cos(Math.PI * phase)) ** 3;
    const half = span.depth + 0.09, end = Math.sqrt(Math.max(0.02, Math.min(1, (total - far) / 0.6 + 0.04)));
    rings.push(Array.from({ length: 28 }, (_, j) => {
      const a = (j / 28) * Math.PI * 2, sin = Math.sin(a), cos = Math.cos(a);
      const r = half * Math.sign(cos) * Math.abs(cos) ** 0.8 * (1 - 0.12 * Math.max(0, sin)) * end;
      const y = sin >= 0 ? -0.34 + (margin + 0.34) * sin ** 0.55 : -0.34 + 0.62 * sin * end;
      return [at.x + at.out[0] * r, y, at.z + at.out[1] * r];
    }));
  }
  return loft(rings, ([, y]) => mix("#a9465a", "#dd8589", (y + 0.6) / 0.75).lerp(new THREE.Color("#e8a39c"), Math.max(0, y - 0.1) * 2.5));
}

// the floor (tongue) or roof (palate) between the two sides of an arch
function sheetGeometry(total, height, colour, reach, outline = () => 1) {
  const rows = 40, cols = 32, pos = [], col = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const at = onArch((total - 0.5) * (i / rows), 1), px = Math.max(0.01, (at.x - 0.45 * at.out[0]) * reach * outline(i / rows)), z = at.z - 0.55 * at.out[1];
    for (let j = 0; j <= cols; j++) {
      const u = -1 + (2 * j) / cols, c = colour(u, i / rows);
      pos.push(u * px, height(u, i / rows), z); col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return mesh(pos, col, idx);
}

function numberSprite(n) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const d = c.getContext("2d");
  d.fillStyle = "#1f2937"; d.font = "600 34px system-ui, sans-serif"; d.textAlign = "center"; d.textBaseline = "middle";
  d.fillText(String(n), 32, 34);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
  s.scale.set(0.6, 0.6, 1);
  return s;
}

// the three metal parts of an implant under its crown; "lift" is how far each rises when taken apart
function implantParts() {
  const metal = new THREE.MeshStandardMaterial({ color: "#aab4bf", metalness: 1, roughness: 0.34 });
  const gold = new THREE.MeshStandardMaterial({ color: "#d6b46a", metalness: 1, roughness: 0.28 });
  const fixture = new THREE.Group(); fixture.scale.y = 0.75; // any longer and it shows through the gum
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.1, 24), metal); core.position.y = -0.55; fixture.add(core);
  for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.22 - i * 0.009, 0.028, 8, 32), metal); t.rotation.x = Math.PI / 2; t.position.y = -0.1 - i * 0.11; fixture.add(t); }
  const abutment = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.55, 24), gold); abutment.position.y = 0.27;
  const screw = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 6), metal); head.position.y = 0.5; screw.add(head);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 16), metal); pin.position.y = 0.1; screw.add(pin);
  return [{ part: fixture, lift: 1.25 }, { part: abutment, lift: 1.7 }, { part: screw, lift: 2.45 }];
}

export default function Jaw3D({ teeth, colours, selected, apart, mouthOpen, arch, chewing, onPick, onFail }) {
  const host = useRef(null), scene = useRef(null), pick = useRef(onPick), [ready, setReady] = useState(false);
  const want = useRef({}); // what the screen asks for; the animation moves towards it
  pick.current = onPick;
  want.current = { selected, apart, mouthOpen, arch, chewing };

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "3D picture of the teeth. Choose a tooth with the list beside it.");
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    // a soft room for the surfaces to reflect, which is what makes enamel and gums look wet rather than plastic
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.32;
    camera.position.set(...VIEWS.both);
    const sun = new THREE.DirectionalLight("#fff4e4", 1.35); sun.position.set(5, 9, 8); world.add(sun);
    const under = new THREE.DirectionalLight("#ffeee4", 1); under.position.set(-4, -9, 6); world.add(under); // or the upper teeth look grey from below
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableDamping = true; controls.minDistance = 9; controls.maxDistance = 30;

    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let goal = null, touched = false;
    controls.addEventListener("start", () => { goal = null; touched = true; }); // the person takes over

    const wet = { vertexColors: true, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.28 };
    const gum = new THREE.MeshPhysicalMaterial(wet);
    const soft = new THREE.MeshPhysicalMaterial({ ...wet, roughness: 0.6, clearcoat: 0.35, side: THREE.DoubleSide });
    const jaws = [new THREE.Group(), new THREE.Group()]; // upper, lower
    const all = new Map();
    jaws.forEach((jaw, j) => {
      world.add(jaw);
      const up = j === 0 ? -1 : 1; // which way the crowns point
      const spans = [];
      let total = 0;
      for (const side of [-1, 1]) {
        let dist = 0;
        for (let p = 1; p <= 8; p++) {
          const n = (j === 0 ? (side < 0 ? 1 : 2) : (side < 0 ? 4 : 3)) * 10 + p, w = WIDTH[p - 1], kind = kindOf(p), at = onArch(dist + w / 2, side);
          if (side > 0) spans.push({ start: dist, end: dist + w, depth: SHAPE[kind].dn * w });
          dist += w; total = dist;
          const root = new THREE.Group(); root.position.set(at.x, 0, at.z); root.rotation.y = at.turn; root.scale.y = up;
          const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
          const crown = new THREE.Mesh(crownGeometry(kind, w * 0.985), enamel); root.add(crown);
          const parts = implantParts(); parts.forEach((x) => { x.part.visible = false; root.add(x.part); });
          const label = numberSprite(n); label.position.set(at.x + at.out[0] * 1.15, -0.25 * up, at.z + at.out[1] * 1.15); jaw.add(label);
          crown.userData.tooth = n; parts.forEach((x) => x.part.traverse((m) => { m.userData.tooth = n; }));
          jaw.add(root); all.set(n, { crown, enamel, parts, lift: 0 });
        }
      }
      const ridge = new THREE.Mesh(gumGeometry(spans, total + 0.12), gum); ridge.scale.y = up; jaw.add(ridge);
      const sheet = new THREE.Mesh(j === 1
        ? sheetGeometry(total, (u, v) => -0.85 + 0.7 * Math.sqrt(1 - u * u) * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.12 + 0.82 * v)))) - 0.09 * bump(u, 0, 0.09) + 0.012 * Math.sin(u * 47) * Math.sin(v * 61), (u, v) => mix("#b14c5c", "#d8747c", 1 - Math.abs(u)).lerp(new THREE.Color("#7c2f3e"), Math.max(0, v - 0.55) * 2), 0.84, (v) => Math.sqrt(Math.min(1, v * 2.4)) * (1 - 0.3 * v * v) * Math.sqrt(Math.max(0, 1 - (Math.max(0, v - 0.6) / 0.4) ** 2)))
        : sheetGeometry(total, (u, v) => -0.3 - 0.45 * (1 - u * u) * Math.min(1, v * 1.8) + 0.035 * Math.sin(v * 34) * bump(u, 0, 0.45) * (1 - v), (u, v) => mix("#d98a86", "#eab4a6", (1 - Math.abs(u)) * v), 1), soft);
      sheet.scale.y = up; // the palate is drawn crown-down
      jaw.add(sheet);
    });

    const ray = new THREE.Raycaster(), point = new THREE.Vector2();
    let start = null;
    const down = (e) => { start = [e.clientX, e.clientY]; };
    const lifted = (e) => {
      if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return; // that was a turn, not a tap
      const r = renderer.domElement.getBoundingClientRect();
      point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(jaws.filter((j) => j.visible), true).find((h) => h.object.userData.tooth && h.object.visible && h.object.parent.visible);
      if (hit) pick.current(hit.object.userData.tooth);
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointerup", lifted);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.2); /* narrow screens: draw smaller so the whole arch fits */ camera.updateProjectionMatrix(); });
    size.observe(el);

    let open = 0, last = performance.now(); // starts closed, so the mouth opens as it appears
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000, w = want.current;
      last = now;
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      const both = w.arch === "both", chewingNow = w.chewing && both;
      const to = chewingNow ? 0.45 * (1 - Math.cos(t * 4.2)) / 2 : w.mouthOpen;
      open += (to - open) * (chewingNow ? 1 : ease);
      jaws[0].visible = w.arch !== "lower";
      jaws[1].visible = w.arch !== "upper";
      const at = [both ? 1.32 + open * 2.2 : 0, both ? -1.32 - open * 1.0 : 0];
      jaws.forEach((jaw, j) => { jaw.position.y += (at[j] - jaw.position.y) * (chewingNow ? 1 : ease); });
      jaws[1].rotation.x += ((both ? open * 0.12 : 0) - jaws[1].rotation.x) * (chewingNow ? 1 : ease); // the lower jaw swings from the back
      jaws[1].position.x = chewingNow ? Math.sin(t * 2.1) * 0.14 : jaws[1].position.x * (1 - ease); // side to side grinding
      // a slow turn to show the shape, until the person takes hold of it
      const sway = !still && !touched && both && !chewingNow ? Math.sin(t * 0.5) * 0.28 : 0;
      jaws.forEach((jaw) => { jaw.rotation.y += (sway - jaw.rotation.y) * ease; });
      for (const [n, tooth] of all) {
        const picked = n === w.selected;
        tooth.lift += ((tooth.implant && picked ? w.apart : 0) - tooth.lift) * ease;
        tooth.parts.forEach((x) => { x.part.position.y = tooth.lift * x.lift; });
        tooth.crown.position.y = tooth.implant ? 0.28 + tooth.lift * 3.2 : 0;
        tooth.enamel.emissive.set(picked ? "#0f766e" : "#000000");
        tooth.enamel.emissiveIntensity = still ? 0.45 : 0.35 + 0.22 * Math.sin(t * 3.5);
      }
      if (goal) { camera.position.lerp(goal, ease); if (camera.position.distanceTo(goal) < 0.02) goal = null; }
      controls.update();
      renderer.render(world, camera);
    });

    scene.current = { all, jaws, look: (name) => { goal = new THREE.Vector3(...VIEWS[name]); } };
    setReady(true);
    return () => {
      renderer.setAnimationLoop(null); size.disconnect(); controls.dispose();
      world.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove(); scene.current = null;
    };
  }, [onFail]);

  useEffect(() => { scene.current?.look(arch); }, [ready, arch]);

  // what the chart says about each tooth
  useEffect(() => {
    const s = scene.current; if (!s) return;
    const chart = new Map(teeth.map((t) => [t.tooth, t.condition]));
    for (const [n, t] of s.all) {
      const c = chart.get(n), gone = c === "missing" || c === "extracted";
      t.implant = c === "implant";
      t.enamel.color.set(c && c !== "healthy" && !t.implant && !gone ? colours[c] : "#ffffff");
      t.enamel.opacity = gone ? 0.14 : 1;
      t.enamel.depthWrite = !gone;
      if (t.enamel.transparent !== gone) { t.enamel.transparent = gone; t.enamel.needsUpdate = true; } // see-through only for a missing tooth
      t.parts.forEach((x) => { x.part.visible = t.implant; });
      t.crown.scale.y = t.implant ? 0.8 : 1;
    }
  }, [ready, teeth, colours]);

  useEffect(() => {
    scene.current?.jaws.forEach((j) => j.children.forEach((o) => { if (o.isSprite) o.visible = arch !== "both"; })); // numbers pile up seen from the front
  }, [ready, arch]);

  return <div ref={host} style={{ width: "100%", height: 440, touchAction: "none" }} />;
}
