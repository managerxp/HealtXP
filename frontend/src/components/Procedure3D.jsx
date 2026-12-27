// Moving 3D cut-away pictures that show a patient how a treatment is done. Built from shapes in code (no model files).
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const PROCEDURE_STEPS = {
  "Implant": [
    ["A missing tooth", "There is a gap where a tooth used to be. The neighbouring teeth stay as they are."],
    ["The gum is opened", "With the area numbed, the gum is moved aside to reach the bone."],
    ["The bone is prepared", "A drill makes a space of the right width and depth for the implant."],
    ["The implant is placed", "A small titanium screw is turned into the bone. It takes the place of the root."],
    ["The bone heals around it", "The gum is closed over a cover cap. The bone grows tightly around the implant over some weeks or months."],
    ["The connector is fitted", "A connector (abutment) is screwed into the implant and stands above the gum."],
    ["The new tooth is fitted", "A crown made to match the other teeth is fixed on top."],
  ],
  "Root canal": [
    ["Decay reaches the nerve", "Decay has gone deep and the soft tissue inside the tooth is inflamed."],
    ["An opening is made", "With the tooth numbed, a small opening is made through the top and the decay is removed."],
    ["The canals are cleaned", "Fine files clean and shape the inside of each root."],
    ["The canals are washed", "A washing liquid clears out what is left."],
    ["The canals are filled", "A rubber-like filling closes each canal from the tip upwards."],
    ["The tooth is sealed", "A filling closes the opening at the top."],
    ["A crown protects it", "A crown is often fitted so the treated tooth does not crack."],
  ],
};

const SECONDS = 4.2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };

// speckled canvas: bone has pores, the gum and tooth only a fine grain
function grain(base, dots, size, count) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const d = c.getContext("2d");
  d.fillStyle = base; d.fillRect(0, 0, 256, 256);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same picture every time
  for (let i = 0; i < count; i++) {
    d.fillStyle = dots[i % dots.length];
    d.beginPath(); d.ellipse(rnd() * 256, rnd() * 256, size * (0.4 + rnd()), size * (0.3 + rnd() * 0.7), rnd() * 3.14, 0, 6.29); d.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.35, 0.35);
  return t;
}

// a shape from points; a point with four numbers is a curve [control x, control y, x, y]
function shape(points) {
  const s = new THREE.Shape();
  points.forEach((p, i) => (i === 0 ? s.moveTo(...p) : p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p)));
  return s;
}
// a thick rounded slice whose flat cut face is at z = front
function slice(points, front, depth, material, bevel = 0.08) {
  const g = new THREE.ExtrudeGeometry(shape(points), { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 28 });
  g.translate(0, 0, front - depth - bevel);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true;
  return m;
}
// a round part, from [radius, height] points
const turned = (profile, material, segments = 64) => { const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material); m.castShadow = true; return m; };

const ENAMEL = [[-0.86, -0.05], [-1.16, 0.5, -1.02, 1.05], [-0.95, 1.62, -0.55, 1.55], [-0.2, 1.45, 0, 1.22], [0.2, 1.45, 0.55, 1.55], [0.95, 1.62, 1.02, 1.05], [1.16, 0.5, 0.86, -0.05]];
const DENTIN = [[-0.78, 0], [-0.82, 0.55, -0.62, 0.95], [-0.45, 1.2, -0.3, 1.05], [0, 0.82, 0.3, 1.05], [0.45, 1.2, 0.62, 0.95], [0.82, 0.55, 0.78, 0], [0.9, -1.2, 0.68, -2.8], [0.56, -3.15, 0.38, -2.8], [0.18, -1.7, 0.16, -1.25], [0, -0.62, -0.16, -1.25], [-0.18, -1.7, -0.38, -2.8], [-0.56, -3.15, -0.68, -2.8], [-0.9, -1.2, -0.78, 0]];
const PULP = [[-0.4, 0], [-0.42, 0.45], [-0.34, 0.78, -0.24, 0.6], [0, 0.38, 0.24, 0.6], [0.34, 0.78, 0.42, 0.45], [0.4, 0], [0.62, -1.3, 0.54, -2.72], [0.45, -2.72], [0.42, -1.5, 0.2, -0.55], [0, -0.28, -0.2, -0.55], [-0.42, -1.5, -0.45, -2.72], [-0.54, -2.72], [-0.62, -1.3, -0.4, 0]];
// one canal filling, measured up from its tip
const canal = (s) => [[s * 0.455, 0], [s * 0.545, 0], [s * 0.62, 1.42, s * 0.4, 2.72], [s * 0.4, 3.15], [s * 0.12, 3.15], [s * 0.2, 2.17], [s * 0.42, 1.22, s * 0.455, 0]];
const CAP = [[-0.95, -0.12], [-1.3, 0.55, -1.14, 1.12], [-1.05, 1.82, -0.56, 1.74], [-0.2, 1.62, 0, 1.4], [0.2, 1.62, 0.56, 1.74], [1.05, 1.82, 1.14, 1.12], [1.3, 0.55, 0.95, -0.12]];

function build(world, kind) {
  const std = (o) => new THREE.MeshPhysicalMaterial(o);
  const bone = std({ map: grain("#e7d3ae", ["#b98f62", "#c9a477", "#f3e6c8"], 6, 620), roughness: 0.82 });
  const gumMat = std({ map: grain("#d4717a", ["#c25e69", "#e28a8f"], 2, 900), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.3 });
  const enamel = () => std({ map: grain("#f4efe2", ["#ece4d0", "#fbf8ef"], 3, 500), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const dentin = std({ map: grain("#e6cd98", ["#d9bb80", "#f0dcae"], 1.6, 1600), roughness: 0.55 });
  const pulp = std({ color: "#c2454d", roughness: 0.35, clearcoat: 0.6, emissive: "#7a0c14", emissiveIntensity: 0, transparent: true });
  const dark = std({ color: "#4a2a22", roughness: 0.9 });
  const metal = std({ color: "#b9c2cc", metalness: 1, roughness: 0.27 });
  const gold = std({ color: "#dcb96e", metalness: 1, roughness: 0.24 });
  const steel = std({ color: "#e4e9ee", metalness: 1, roughness: 0.15 });
  const g = () => { const x = new THREE.Group(); world.add(x); return x; };

  // the jaw bone under everything, and a healthy neighbour on each side
  world.add(slice([[-4.1, -4.1], [4.1, -4.1], [4.1, -0.35], [2.6, -0.2, 1.3, -0.3], [0, -0.42, -1.3, -0.3], [-2.6, -0.2, -4.1, -0.35]], 0, 1.7, bone, 0.14));
  const tooth = (x) => { const t = g(); t.position.x = x; t.add(slice(ENAMEL, 0.1, 1.0, enamel(), 0.14), slice(DENTIN, 0.16, 0.9, dentin, 0.06), slice(PULP, 0.2, 0.05, std({ color: "#c9737a", roughness: 0.45 }), 0.02)); return t; };
  const neighbour = (x) => { tooth(x).scale.set(0.92, 0.95, 1); };
  neighbour(-2.55); neighbour(2.55);
  const gumPiece = (points) => slice(points, 0.3, 1.9, gumMat, 0.12);
  const gumSide = (s) => world.add(gumPiece([[s * 1.45, -0.34], [s * 1.62, 0.16, s * 1.85, 0.04], [s * 2.55, -0.14, s * 3.25, 0.04], [s * 3.55, 0.2, s * 4.05, 0.02], [s * 4.05, -0.5], [s * 2.6, -0.38, s * 1.45, -0.55]]));

  if (kind === "Root canal") {
    gumSide(-1); gumSide(1);
    for (const s of [-1, 1]) world.add(gumPiece([[s * 0.93, -0.3], [s * 1.0, 0.2, s * 1.18, 0.05], [s * 1.45, -0.34], [s * 1.45, -0.55], [s * 0.9, -0.55]]));
    const t = tooth(0);
    t.children[2].material = pulp;
    const empty = slice(PULP, 0.19, 0.05, dark, 0.02); t.add(empty);
    const at = (mesh, y) => { mesh.position.y = y; t.add(mesh); return mesh; };
    const hole = at(slice([[-0.27, -0.95], [0.27, -0.95], [0.4, 0], [-0.4, 0]], 0.23, 0.04, dark, 0.02), 1.5);
    const decay = at(slice([[-0.72, 0.1], [-0.5, 0.45, -0.1, 0.12], [0.05, -0.2, -0.16, -0.55], [-0.3, -0.95, -0.42, -0.5], [-0.8, -0.35, -0.72, 0.1]], 0.25, 0.03, std({ color: "#3d2417", roughness: 0.95 }), 0.02), 1.38);
    const fills = [-1, 1].map((s) => at(slice(canal(s), 0.25, 0.04, std({ color: "#ec8a5a", roughness: 0.4, clearcoat: 0.5 }), 0.012), -2.72));
    const water = std({ color: "#4fb6e8", roughness: 0.05, transmission: 0.3, transparent: true, clearcoat: 1 });
    const wash = at(slice(PULP, 0.27, 0.03, water, 0.02), 0);
    const bubbles = Array.from({ length: 22 }, (_, i) => at(new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.012, 12, 12), water), 0));
    const seal = at(slice([[-0.3, -0.12], [0, -0.34], [0.3, -0.12], [0.41, 0], [0.42, 0.55], [0.27, 0.6], [0.4, 1.47], [-0.4, 1.47], [-0.27, 0.6], [-0.42, 0.55], [-0.41, 0]], 0.27, 0.05, std({ color: "#dfe7ee", roughness: 0.2, clearcoat: 1 }), 0.02), 0);
    const bur = new THREE.Group();
    const burHead = turned([[0, -0.3], [0.17, -0.22], [0.22, 0], [0.13, 0.18], [0.06, 0.22], [0.06, 1.6], [0.2, 1.65], [0.2, 2.6], [0, 2.6]], steel, 24);
    for (let i = 0; i < 6; i++) { const blade = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 24, 2.2), metal); blade.rotation.set(0.9, (i * Math.PI) / 3, 0); blade.position.y = -0.08; bur.add(blade); }
    bur.add(burHead); bur.position.z = 0.5; world.add(bur);
    const files = [-1, 1].map((s) => {
      const file = new THREE.Group();
      file.add(turned([[0, -3.3], [0.022, -2.9], [0.055, 0], [0.055, 0.5], [0, 0.5]], steel, 12));
      for (let i = 0; i < 26; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 + i * 0.0014, 0.012, 6, 16), metal); r.rotation.x = Math.PI / 2 + 0.25; r.position.y = -3.15 + i * 0.1; file.add(r); }
      const grip = turned([[0, 0.45], [0.16, 0.55], [0.11, 0.75], [0.17, 0.95], [0.1, 1.15], [0, 1.2]], std({ color: s < 0 ? "#f2c230" : "#d9493f", roughness: 0.35, clearcoat: 1 }), 24);
      file.add(grip); file.rotation.z = s * 0.11; file.position.z = 0.42; world.add(file);
      return { file, s };
    });
    const cap = slice(CAP, 0.55, 1.6, std({ color: "#f7f3e8", roughness: 0.12, clearcoat: 1, transparent: true }), 0.14); world.add(cap);

    return (p, t2) => {
      const k = (i) => smooth((p - i) / 0.75), live = (i) => p >= i && p < i + 1;
      pulp.emissiveIntensity = p < 1 ? 0.35 + 0.35 * Math.sin(t2 * 4) : 0;
      pulp.opacity = 1 - k(2); pulp.visible = pulp.opacity > 0.01;
      decay.scale.setScalar(Math.max(0.001, 1 - k(1)));
      hole.scale.y = Math.max(0.001, k(1));
      bur.visible = live(1);
      const drill = clamp((p - 1) / 0.85);
      bur.position.y = 3.6 - Math.sin(Math.PI * drill) * 2.45; bur.rotation.y = t2 * 30; bur.position.x = Math.sin(t2 * 9) * 0.05;
      files.forEach(({ file, s }) => {
        file.visible = live(2);
        const down = smooth((p - 2) / 0.2) * (1 - smooth((p - 2.82) / 0.18));
        file.position.set(s * (0.1 + 0.14 * down), 5.4 - down * 4.55 + (live(2) ? Math.sin(t2 * 8 + s) * 0.16 * down : 0), 0.42);
        file.rotation.y = t2 * 5 * s;
      });
      water.opacity = p < 3 ? 0 : 0.75 * smooth((p - 3) / 0.25) * (1 - smooth((p - 3.8) / 0.2));
      wash.visible = water.opacity > 0.01;
      bubbles.forEach((b, i) => {
        b.visible = wash.visible;
        const rise = (t2 * 0.45 + i / bubbles.length) % 1, s = i % 2 ? 1 : -1;
        b.position.set(s * (0.5 - 0.28 * rise ** 2) + Math.sin(t2 * 3 + i) * 0.04, -2.6 + rise * 3.1, 0.34);
      });
      fills.forEach((f) => { f.visible = p >= 4; f.scale.y = Math.max(0.001, k(4)); });
      seal.visible = p >= 5; seal.scale.y = Math.max(0.001, k(5));
      cap.visible = p >= 6; cap.position.y = (1 - k(6)) * 3.2; cap.material.opacity = 1 - 0.45 * smooth((p - 6.75) / 0.25);
    };
  }

  // ---- implant
  gumSide(-1); gumSide(1);
  // the two flaps over the gap, hinged at their outer edge
  const flaps = [-1, 1].map((s) => {
    const hinge = g(); hinge.position.set(s * 1.45, -0.4, 0);
    const piece = gumPiece([[0, 0.06], [-s * 0.6, 0.24, -s * 1.43, 0.14], [-s * 1.43, -0.14], [-s * 0.7, -0.08, 0, -0.14]]);
    hinge.add(piece); return { hinge, s };
  });
  const socket = slice([[-0.34, 0], [0.34, 0], [0.3, -2.1], [0, -2.45, -0.3, -2.1]], 0.04, 0.02, dark, 0.02); socket.position.y = -0.36; world.add(socket);
  const drill = new THREE.Group();
  drill.add(turned([[0, -2.3], [0.2, -2.0], [0.24, 0], [0.11, 0.15], [0.11, 0.9], [0.3, 1.0], [0.3, 1.9], [0, 1.9]], steel, 32));
  const flute = new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => { const a = i * 0.28; return new THREE.Vector3(Math.cos(a) * 0.245, -2 + i * 0.022, Math.sin(a) * 0.245); }));
  drill.add(new THREE.Mesh(new THREE.TubeGeometry(flute, 240, 0.035, 8), metal));
  drill.position.z = 0.34; world.add(drill);
  const thread = [[0, -2.38], [0.2, -2.34]];
  for (let y = -2.2, i = 0; y < -0.3; y += 0.085, i++) thread.push([(i % 2 ? 0.29 : 0.42) * (0.78 + 0.22 * clamp((y + 2.2) / 1.2)), y]);
  thread.push([0.36, -0.22], [0.36, 0], [0.2, 0.02], [0, 0.02]);
  const implant = turned(thread, metal); implant.position.z = 0.2; world.add(implant);
  const cover = turned([[0, 0], [0.3, 0], [0.27, 0.12], [0, 0.17]], gold); cover.position.z = 0.2; world.add(cover);
  const glow = std({ color: "#34d399", emissive: "#10b981", emissiveIntensity: 0.8, transparent: true, depthWrite: false });
  const halo = turned(thread.map(([r, y]) => [r ? r + 0.14 : 0, y - (r ? 0 : 0.1)]), glow, 48); halo.position.z = 0.2; world.add(halo);
  const abutment = turned([[0, 0], [0.3, 0], [0.36, 0.28], [0.27, 0.42], [0.22, 1.05], [0.16, 1.12], [0, 1.12]], gold); abutment.position.z = 0.2; world.add(abutment);
  const cap = slice(CAP, 0.62, 1.25, std({ color: "#f7f3e8", roughness: 0.12, clearcoat: 1, transparent: true }), 0.14); cap.scale.set(0.95, 0.9, 1); world.add(cap);
  const TOP = -0.42; // where the top of the implant sits

  return (p, t2) => {
    const k = (i) => smooth((p - i) / 0.75), live = (i) => p >= i && p < i + 1;
    const open = k(1) * (1 - smooth((p - 4) / 0.4)) + smooth((p - 5) / 0.3) * 0.12; // open to work, closed to heal, parted by the connector
    flaps.forEach(({ hinge, s }) => { hinge.rotation.z = -s * open * 1.15; });
    socket.visible = p >= 2; socket.scale.y = Math.max(0.001, smooth((p - 2.15) / 0.55));
    drill.visible = live(2);
    const d = clamp((p - 2) / 0.9);
    drill.position.y = 4.6 - Math.sin(Math.PI * d) * 4.55; drill.rotation.y = -t2 * 26;
    const inPlace = k(3);
    implant.visible = p >= 3; implant.position.y = TOP + (1 - inPlace) * 3.6; implant.rotation.y = inPlace * Math.PI * 9;
    cover.visible = p >= 3.75 && p < 5; cover.position.y = TOP + 0.02 + (1 - smooth((p - 3.75) / 0.2)) * 1.2;
    halo.visible = live(4); halo.position.y = TOP; glow.opacity = halo.visible ? 0.16 + 0.14 * Math.sin(t2 * 3) : 0;
    abutment.visible = p >= 5; abutment.position.y = TOP + (1 - k(5)) * 2.6; abutment.rotation.y = k(5) * Math.PI * 4;
    cap.visible = p >= 6; cap.position.y = 0.05 + (1 - k(6)) * 3.2; cap.material.opacity = 1 - 0.3 * smooth((p - 6.75) / 0.25);
  };
}

export default function Procedure3D({ kind, onFail }) {
  const host = useRef(null), steps = PROCEDURE_STEPS[kind], n = steps.length;
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(!still);
  const clock = useRef({ p: 0, stopAt: n - 0.001, playing: !still });
  clock.current.playing = playing;
  // a step number plays just that step (or shows its result when motion is turned off); Play runs to the end
  const goTo = (i) => { Object.assign(clock.current, { p: still ? i + 0.999 : i + 0.001, stopAt: i + 0.999 }); setStep(i); setPlaying(!still); };
  const play = () => { if (!playing) { if (clock.current.p >= n - 0.01) { clock.current.p = 0; setStep(0); } clock.current.stopAt = n - 0.001; } setPlaying(!playing); };

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", `3D picture showing the steps of: ${kind}`);
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.45;
    const sun = new THREE.DirectionalLight("#fff3e2", 1.7); sun.position.set(3.5, 6, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    world.add(sun);
    const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(-6, 2, 3); world.add(rim);
    camera.position.set(2.2, 1.4, 13);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -0.55, 0); controls.enablePan = false; controls.enableDamping = true; controls.minDistance = 6; controls.maxDistance = 18;
    controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1; controls.minPolarAngle = 0.7; controls.maxPolarAngle = 2.1; // the cut face is the front
    const show = build(world, kind);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.15); camera.updateProjectionMatrix(); });
    size.observe(el);
    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const c = clock.current, dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // the first frame can carry an older time
      if (c.playing) {
        c.p = Math.min(c.stopAt, c.p + dt / SECONDS);
        setStep(Math.floor(c.p)); // React skips the redraw while the number is unchanged
        if (c.p >= c.stopAt) { c.playing = false; setPlaying(false); }
      }
      show(c.p, now / 1000);
      controls.update();
      renderer.render(world, camera);
    });
    return () => {
      renderer.setAnimationLoop(null); size.disconnect(); controls.dispose();
      world.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, [kind, n, onFail]);

  const btn = (on) => ({ padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, border: "1px solid #0F766E", background: on ? "#0F766E" : "transparent", color: on ? "#fff" : "inherit", cursor: "pointer" });
  return (
    <div>
      <div style={{ borderRadius: 12, overflow: "hidden", background: "radial-gradient(120% 100% at 50% 20%, #2b4a57 0%, #142129 70%)" }}>
        <div ref={host} style={{ width: "100%", height: "min(480px, 62vh)", touchAction: "none" }} />
      </div>
      <div aria-live="polite" style={{ margin: "10px 0 8px", minHeight: 48 }}><strong>Step {step + 1} of {n}: {steps[step][0]}</strong><div style={{ fontSize: 14, opacity: 0.8 }}>{steps[step][1]}</div></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <button type="button" style={{ ...btn(true), minWidth: 76 }} onClick={play}>{playing ? "Pause" : "Play"}</button>
        {steps.map(([title], i) => <button key={title} type="button" style={btn(i === step)} aria-current={i === step ? "step" : undefined} aria-label={`Step ${i + 1}: ${title}`} title={title} onClick={() => goTo(i)}>{i + 1}</button>)}
      </div>
      <div style={{ fontSize: 12, opacity: 0.65, marginTop: 6 }}>A drawing to explain the treatment, not this patient's scan. Drag to turn it.</div>
    </div>
  );
}
