// A rotating picture of the adult mouth, built from simple shapes (no model files). The patient's right is on the
// left of the screen, as in the flat chart. Draws only when something changes.
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const WIDTH = [0.9, 0.72, 0.84, 0.8, 0.8, 1.12, 1.08, 0.98]; // by position from the middle
const kindOf = (p) => (p <= 2 ? "incisor" : p === 3 ? "canine" : p <= 5 ? "premolar" : "molar");

// point and direction on the arch at a distance from the middle (side -1 = patient's right)
const curve = (x) => 7.2 - 0.34 * x * x;
function onArch(dist, side) {
  let x = 0, gone = 0;
  while (gone < dist) { const nx = x + 0.01; gone += Math.hypot(0.01, curve(nx) - curve(x)); x = nx; }
  return { x: side * x, z: curve(x) - 3.6, turn: Math.atan(side * 0.68 * x) };
}

function crownGeometry(kind, w) {
  const g = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.42, 0.25], [0.5, 0.65], [0.47, 0.92], [0.34, 1.02], [0.15, 1.04], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  const v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    let x = v.getX(i), y = v.getY(i), z = v.getZ(i);
    const r = Math.hypot(x, z), a = Math.atan2(z, x), top = Math.max(0, (y - 0.7) / 0.34);
    if (kind === "molar") y += top * (r / 0.47) * 0.13 * Math.cos(4 * a - Math.PI);
    if (kind === "premolar") y += top * (r / 0.47) * 0.14 * Math.cos(2 * a - Math.PI);
    if (kind === "canine") y += Math.max(0, 1 - r / 0.45) * 0.36 * Math.min(1, y);
    if (kind === "incisor") { z *= 1 - 0.7 * Math.min(1, y); x *= 1 + 0.08 * Math.min(1, y); }
    else z *= kind === "molar" ? 1 : 0.95;
    v.setXYZ(i, x * w * 0.98, y, z * (kind === "molar" ? w * 0.95 : 0.8));
  }
  g.computeVertexNormals();
  return g;
}

function numberSprite(n) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const d = c.getContext("2d");
  d.fillStyle = "#1f2937"; d.font = "600 34px system-ui, sans-serif"; d.textAlign = "center"; d.textBaseline = "middle";
  d.fillText(String(n), 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(0.6, 0.6, 1);
  return s;
}

// the four parts of an implant, bottom to top; "lift" is how far each rises when taken apart
function implantParts() {
  const metal = new THREE.MeshStandardMaterial({ color: "#8d99a6", metalness: 0.75, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: "#c9a45c", metalness: 0.7, roughness: 0.35 });
  const fixture = new THREE.Group(); fixture.scale.y = 0.75; // any longer and it shows through the gum
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.1, 20), metal); core.position.y = -0.55; fixture.add(core);
  for (let i = 0; i < 7; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.22 - i * 0.012, 0.035, 8, 24), metal); t.rotation.x = Math.PI / 2; t.position.y = -0.12 - i * 0.14; fixture.add(t); }
  const abutment = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.55, 20), gold); abutment.position.y = 0.27;
  const screw = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 6), metal); head.position.y = 0.5; screw.add(head);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 12), metal); pin.position.y = 0.1; screw.add(pin);
  return [{ part: fixture, lift: 1.25 }, { part: abutment, lift: 1.7 }, { part: screw, lift: 2.45 }];
}

// where the camera sits: the whole mouth from the front, or one arch from its biting side
const VIEWS = { both: [0, 5, 19], lower: [0, 13.5, 5.5], upper: [0, -13.5, 5.5] };

export default function Jaw3D({ teeth, colours, selected, apart, mouthOpen, arch, onPick, onFail }) {
  const host = useRef(null), scene = useRef(null), pick = useRef(onPick), [ready, setReady] = useState(false);
  pick.current = onPick;

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "3D picture of the teeth. Choose a tooth with the list beside it.");
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(...VIEWS.both);
    world.add(new THREE.HemisphereLight("#ffffff", "#9aa5b1", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 1.4); sun.position.set(4, 9, 8); world.add(sun);
    const under = new THREE.DirectionalLight("#ffffff", 1.3); under.position.set(-4, -9, 6); world.add(under); // or the upper teeth look grey from below
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.minDistance = 9; controls.maxDistance = 30; controls.target.set(0, 0, 0);
    const draw = () => renderer.render(world, camera);
    controls.addEventListener("change", draw);
    controls.update();

    const gum = new THREE.MeshStandardMaterial({ color: "#e39a9a", roughness: 0.7, transparent: true, opacity: 0.92 });
    const jaws = [new THREE.Group(), new THREE.Group()]; // upper, lower
    const all = new Map();
    jaws.forEach((jaw, j) => {
      world.add(jaw);
      const up = j === 0 ? -1 : 1; // which way the crowns point
      const path = [];
      for (const side of [-1, 1]) {
        let dist = 0;
        for (let p = 1; p <= 8; p++) {
          const n = (j === 0 ? (side < 0 ? 1 : 2) : (side < 0 ? 4 : 3)) * 10 + p, w = WIDTH[p - 1], at = onArch(dist + w / 2, side);
          dist += w + 0.04;
          path.push({ x: at.x, order: side * p, z: at.z });
          const root = new THREE.Group(); root.position.set(at.x, 0, at.z); root.rotation.y = at.turn; root.scale.y = up;
          const body = new THREE.Group(); root.add(body);
          const enamel = new THREE.MeshStandardMaterial({ color: "#f4efe2", roughness: 0.3, transparent: true });
          const crown = new THREE.Mesh(crownGeometry(kindOf(p), w), enamel); body.add(crown);
          const parts = implantParts(); parts.forEach((x) => { x.part.visible = false; body.add(x.part); });
          const label = numberSprite(n); label.position.set(Math.sin(at.turn) * 1.15, -0.25, Math.cos(at.turn) * 1.15); label.position.y *= up; label.position.x += at.x; label.position.z += at.z; jaw.add(label);
          crown.userData.tooth = n; parts.forEach((x) => x.part.traverse((m) => { m.userData.tooth = n; }));
          jaw.add(root); all.set(n, { body, crown, enamel, parts });
        }
      }
      path.sort((a, b) => a.order - b.order);
      const line = new THREE.CatmullRomCurve3(path.map((q) => new THREE.Vector3(q.x, -0.42 * up, q.z)));
      jaw.add(new THREE.Mesh(new THREE.TubeGeometry(line, 120, 0.46, 16), gum));
    });

    const ray = new THREE.Raycaster(), point = new THREE.Vector2();
    let start = null;
    const down = (e) => { start = [e.clientX, e.clientY]; };
    const up = (e) => {
      if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return; // that was a turn, not a tap
      const r = renderer.domElement.getBoundingClientRect();
      point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(jaws.filter((j) => j.visible), true).find((h) => h.object.userData.tooth && h.object.visible && h.object.parent.visible);
      if (hit) pick.current(hit.object.userData.tooth);
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointerup", up);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.2); /* narrow screens: draw smaller so the whole arch fits */ camera.updateProjectionMatrix(); draw(); });
    size.observe(el);
    const look = (name) => { camera.position.set(...VIEWS[name]); controls.target.set(0, 0, 0); controls.update(); };
    scene.current = { all, jaws, draw, look };
    setReady(true);
    return () => {
      size.disconnect(); controls.dispose();
      world.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      renderer.dispose(); renderer.domElement.remove(); scene.current = null;
    };
  }, [onFail]);

  useEffect(() => { scene.current?.look(arch); }, [ready, arch]);

  useEffect(() => {
    const s = scene.current; if (!s) return;
    const chart = new Map(teeth.map((t) => [t.tooth, t.condition]));
    for (const [n, t] of s.all) {
      const c = chart.get(n), gone = c === "missing" || c === "extracted", isImplant = c === "implant", lift = isImplant && n === selected ? apart : 0;
      t.enamel.color.set(c && c !== "healthy" && !isImplant && !gone ? colours[c] : "#f4efe2");
      t.enamel.opacity = gone ? 0.16 : 1;
      t.enamel.emissive.set(n === selected ? "#0f766e" : "#000000");
      t.enamel.emissiveIntensity = 0.45;
      t.parts.forEach((x) => { x.part.visible = isImplant; x.part.position.y = lift * x.lift; });
      t.crown.position.y = isImplant ? 0.28 + lift * 3.2 : 0;
      t.crown.scale.y = isImplant ? 0.75 : 1;
    }
    s.jaws.forEach((j) => j.children.forEach((o) => { if (o.isSprite) o.visible = arch !== "both"; })); // numbers pile up seen from the front
    s.jaws[0].visible = arch !== "lower";
    s.jaws[1].visible = arch !== "upper";
    s.jaws[0].position.y = arch === "both" ? 1.35 + mouthOpen * 2.6 : 0;
    s.jaws[1].position.y = arch === "both" ? -1.35 - mouthOpen * 0.6 : 0;
    s.draw();
  }, [ready, teeth, colours, selected, apart, mouthOpen, arch]);

  return <div ref={host} style={{ width: "100%", height: 440, touchAction: "none" }} />;
}
