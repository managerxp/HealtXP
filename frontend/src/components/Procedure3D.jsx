// Moving 3D cut-away pictures that show a patient how a treatment is done. Real teeth with the gum and
// bone round them, cut open at the middle tooth (blender/make_treatment.py).
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { grained } from "./stage3d";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelsUrl from "../assets/models/treatment.glb?url";
import { labels } from "./labels3d";
gsap.ticker.lagSmoothing(0);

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
  "Filling": [
    ["Decay in the tooth", "There is a small hole of decay in the hard outer part of the tooth."],
    ["The decay is removed", "The soft, damaged part is cleaned away."],
    ["The filling is placed", "Tooth-coloured material is built up in the space."],
    ["A light hardens it", "A blue light sets the filling in a few seconds."],
    ["Shaped and polished", "The filling is smoothed so the bite feels normal."],
  ],
  "Crown": [
    ["A weak tooth", "A large part of the tooth is damaged and may break."],
    ["The tooth is shaped", "The outside is trimmed to make room for the crown."],
    ["A temporary cover", "A temporary crown protects the tooth while the final one is made."],
    ["The new crown is fixed", "The finished crown is cemented over the tooth."],
  ],
  "Extraction": [
    ["A tooth that cannot be saved", "The damage is too deep to repair."],
    ["The tooth is loosened", "With the area numbed, the tooth is gently moved until it comes free."],
    ["The tooth is taken out", "It is lifted out of its socket."],
    ["The space heals", "The socket fills in over some weeks. The space can later take an implant or a bridge."],
  ],
};
// where the camera looks on each step: [left-right, up-down, distance]
const VIEW = {
  "Root canal": [[0.3, -0.7, 12], [0.1, -0.1, 10], [0, -0.3, 11], [0, -0.8, 10.5], [0, -0.8, 10.5], [0, -0.1, 10], [0.3, -0.7, 12]],
  "Implant": [[0.3, -0.9, 12], [0, -0.3, 11], [0, -0.5, 11.5], [0, -0.8, 11], [0, -1.3, 10], [0, -0.3, 10.5], [0.3, -0.7, 12]],
  "Filling": [[0.3, -0.7, 12], [-0.2, 0.7, 8.5], [-0.2, 0.7, 8.5], [-0.2, 0.9, 9], [0.1, 0, 10.5]],
  "Crown": [[0.3, -0.7, 12], [0, 0.4, 9.5], [0, 0.2, 10], [0.3, -0.7, 12]],
  "Extraction": [[0.3, -0.7, 12], [0, -0.3, 11], [0, 0.4, 14], [0, -0.9, 11]],
};

const SECONDS = 4.2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const inOut = gsap.parseEase("power2.inOut"), land = gsap.parseEase("back.out(1.3)");
const smooth = (v) => inOut(clamp(v));

// a round metal part, from [radius, height] points
const turned = (profile, material, segments = 48) => { const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material); m.castShadow = true; return m; };

// "parts" are the meshes of blender/make_treatment.py; 1 unit is about 4.8 mm, the neck of the middle tooth is at 0
function build(world, kind, parts) {
  const LOOKS = {
    tooth: { roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08, ior: 1.6 },
    dentine: { roughness: 0.5, clearcoat: 0.15 },
    gum: { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color("#ff9d95"), sheenRoughness: 0.5 },
    bone: { roughness: 0.75 },
    nerve: { roughness: 0.35, clearcoat: 0.6, emissive: "#7a0c14", emissiveIntensity: 0, transparent: true },
    decay: { roughness: 0.95 },
    metal: { metalness: 1, roughness: 0.3 },
  };
  const std = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
  // the model carries its own colours; the look is only how shiny and wet it is. A "level" hides what is above (or below) a height
  const put = (name, look, extra = {}) => {
    const m = new THREE.Mesh(parts[name].geometry.clone(), std({ vertexColors: !extra.color, ...LOOKS[look], ...extra }));
    if (look === "gum") grained(m.material, 9, 0.012);
    if (look === "bone") grained(m.material, 7, 0.01);
    m.position.copy(parts[name].position); m.castShadow = m.receiveShadow = true; world.add(m);
    return m;
  };
  const level = (mesh, from, to) => { const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), to); mesh.material.clippingPlanes = [plane]; return (t) => { plane.constant = from + (to - from) * t; mesh.visible = t > 0.001; }; };
  const steel = std({ color: "#e4e9ee", metalness: 1, roughness: 0.15 }), metal = std({ color: "#b9c2cc", metalness: 1, roughness: 0.27 }), gold = std({ color: "#dcb96e", metalness: 1, roughness: 0.24 });

  put("neighbours", "tooth");
  const makeBur = () => {
    const bur = new THREE.Group();
    bur.add(turned([[0, -0.3], [0.17, -0.22], [0.22, 0], [0.13, 0.18], [0.06, 0.22], [0.06, 1.6], [0.2, 1.65], [0.2, 2.6], [0, 2.6]], steel, 24));
    for (let i = 0; i < 6; i++) { const blade = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 24, 2.2), metal); blade.rotation.set(0.9, (i * Math.PI) / 3, 0); blade.position.y = -0.08; bur.add(blade); }
    world.add(bur);
    return bur;
  };
  const after = (p) => (i, len = 0.75) => smooth((p - i) / len), during = (p) => (i) => p >= i && p < i + 1;

  if (kind !== "Implant") { put("gum", "gum"); put("bone", "bone"); }

  if (kind === "Filling") {
    put("enamelFilling", "tooth"); put("dentineFilling", "dentine"); put("nerve", "nerve");
    const decay = put("decay", "decay"), clean = level(decay, 0.7, 1.75);
    const filling = put("decay", "tooth", { color: "#f4ead0", emissive: "#2a7fff", emissiveIntensity: 0 }), fill = level(filling, 0.7, 1.75);
    const bur = makeBur();
    const lamp = turned([[0, 0], [0.45, 1.5], [0.46, 1.6], [0, 1.6]], std({ color: "#4aa8ff", emissive: "#2a7fff", emissiveIntensity: 1.5, transparent: true, opacity: 0.35, depthWrite: false })); lamp.castShadow = false;
    const wand = turned([[0, 1.6], [0.5, 1.65], [0.3, 2.0], [0.24, 3.6], [0, 3.6]], steel);
    const light = new THREE.Group(); light.add(lamp, wand); world.add(light);
    return (p, t) => {
      const k = after(p), live = during(p), work = clamp((p - Math.floor(p)) / 0.85);
      clean(1 - k(1)); // the decay goes from the top down
      bur.visible = live(1) || live(4);
      bur.position.set(-0.6 + Math.sin(t * 9) * (live(4) ? 0.2 : 0.08), 4.2 - Math.sin(Math.PI * work) * (live(4) ? 2.35 : 3), 0.05); bur.rotation.y = t * 30;
      fill([0, 1, 2].reduce((sum, i) => sum + smooth((p - 2 - i * 0.27) / 0.22) / 3, 0)); // built up in three layers
      filling.material.roughness = 0.5 - 0.35 * k(4);
      light.visible = live(3); light.position.set(-0.62, 1.7 + (1 - smooth((p - 3) / 0.25)) * 2, 0);
      filling.material.emissiveIntensity = live(3) ? 0.25 + 0.15 * Math.sin(t * 12) : 0;
    };
  }

  if (kind === "Crown") {
    const shell = put("enamelBroken", "tooth", { roughness: 0.4, clearcoat: 0.35 }), bad = put("dentineBroken", "dentine"), core = put("dentine", "dentine"); put("nerve", "nerve");
    const shave = level(shell, -0.12, 1.75), cap = put("cap", "tooth"), temp = put("cap", "tooth", { color: "#d9c69c", roughness: 0.55, clearcoat: 0.1 });
    const bur = makeBur();
    return (p, t) => {
      const k = after(p), live = during(p);
      shave(1 - k(1)); // the weak outside is taken down; the inner tooth, built up again, stays
      bad.visible = p < 1.45; core.visible = !bad.visible;
      const turn = clamp((p - 1) / 0.85) * Math.PI * 3;
      bur.visible = live(1); bur.position.set(-Math.cos(turn) * 1.1, 1.9 - 1.5 * k(1) + Math.abs(Math.sin(turn)) * 0.3, 0.25); bur.rotation.y = t * 30;
      temp.visible = p >= 2 && p < 3.35; temp.position.y = (1 - land(clamp((p - 2) / 0.75))) * 3 + smooth((p - 3) / 0.35) * 3;
      cap.visible = p >= 3.3; cap.position.y = (1 - land(clamp((p - 3.3) / 0.6))) * 3.2;
    };
  }

  if (kind === "Extraction") {
    const tooth = put("molarBroken", "tooth", { roughness: 0.4, clearcoat: 0.35 });
    const bone = put("socketFill", "bone"), grow = level(bone, -3, -0.2), gum = put("gumHeal", "gum");
    return (p, t) => {
      const live = during(p), out = smooth((p - 2) / 0.8), heal = smooth((p - 3) / 0.6), close = smooth((p - 3.45) / 0.4);
      const wobble = live(1) ? Math.sin(t * 10) * 0.06 * Math.sin(Math.PI * clamp((p - 1) / 0.9)) : 0;
      tooth.rotation.z = wobble + out * 0.16; tooth.position.y = smooth((p - 1) / 0.9) * 0.18 + out * 4.8; tooth.visible = p < 3;
      grow(p >= 3 ? heal : 0); // new bone fills the socket from the bottom, then the gum closes over it
      gum.visible = close > 0.01; gum.scale.set(1, Math.max(0.01, close), 1);
    };
  }

  if (kind === "Root canal") {
    put("enamelOpen", "tooth"); put("dentineOpen", "dentine");
    const nerve = put("nerve", "nerve"), away = level(put("plug", "tooth"), 0.45, 1.75);
    const filled = level(put("nerve", "dentine", { color: "#e08a5c" }), -2.85, 0.3);
    const core = put("nerve", "tooth", { color: "#e6ebf0" }), base = level(core, 0.27, 0.9); core.material.clippingPlanes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.27));
    const seal = level(put("plug", "tooth", { color: "#ece7da" }), 0.4, 1.75);
    const water = put("nerve", "nerve", { color: "#4fb6e8", roughness: 0.05, emissive: "#000000", depthWrite: false }); water.scale.setScalar(0.995); water.castShadow = false;
    const bubbles = Array.from({ length: 22 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.028 + (i % 3) * 0.01, 12, 12), water.material); world.add(b); return b; });
    const bur = makeBur();
    const files = [-1, 1].map((s) => {
      const file = new THREE.Group();
      file.add(turned([[0, -3.3], [0.022, -2.9], [0.05, 0], [0.05, 0.5], [0, 0.5]], steel, 12));
      for (let i = 0; i < 26; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 + i * 0.0012, 0.011, 6, 16), metal); r.rotation.x = Math.PI / 2 + 0.25; r.position.y = -3.15 + i * 0.1; file.add(r); }
      file.add(turned([[0, 0.45], [0.16, 0.55], [0.11, 0.75], [0.17, 0.95], [0.1, 1.15], [0, 1.2]], std({ color: s < 0 ? "#f2c230" : "#d9493f", roughness: 0.35, clearcoat: 1 }), 24));
      file.rotation.order = "ZYX"; // spins about its own length, so it stays in the canal
      file.rotation.z = s < 0 ? 0.1 : 0.153; // along the real canal on each side
      world.add(file);
      return { file, s };
    });
    const cap = put("cap", "tooth");
    return (p, t) => {
      const k = after(p), live = during(p);
      nerve.material.emissiveIntensity = p < 1 ? 0.35 + 0.35 * Math.sin(t * 4) : 0;
      nerve.material.opacity = 1 - k(2); nerve.visible = nerve.material.opacity > 0.01;
      away(1 - k(1));
      bur.visible = live(1);
      bur.position.set(Math.sin(t * 9) * 0.06 - 0.1, 4.2 - Math.sin(Math.PI * clamp((p - 1) / 0.85)) * 3.3, 0.05); bur.rotation.y = t * 30;
      files.forEach(({ file, s }) => {
        file.visible = live(2);
        const down = smooth((p - 2) / 0.2) * (1 - smooth((p - 2.82) / 0.18));
        file.position.set(s < 0 ? -0.62 : 0.32, 5.4 - down * 4.35 + (live(2) ? Math.sin(t * 8 + s) * 0.08 * down : 0), 0.06);
        file.rotation.y = t * 5 * s;
      });
      water.material.opacity = p < 3 ? 0 : 0.7 * smooth((p - 3) / 0.25) * (1 - smooth((p - 3.8) / 0.2)); water.visible = water.material.opacity > 0.01;
      bubbles.forEach((b, i) => {
        b.visible = water.visible;
        const rise = (t * 0.45 + i / bubbles.length) % 1, s = i % 2 ? 1 : -1;
        b.position.set(s * (0.62 - 0.12 * rise) + Math.sin(t * 3 + i) * 0.03, -2.3 + rise * 2.9, 0.03);
      });
      filled(p >= 4 ? k(4) : 0);
      base(smooth((p - 5) / 0.3)); seal(smooth((p - 5.2) / 0.55));
      cap.visible = p >= 6; cap.position.y = (1 - k(6)) * 3.2;
    };
  }

  // ---- implant
  put("gumSide", "gum"); put("ridge", "bone");
  const flap = put("flap", "gum"), round = put("flapRound", "gum"), takeOut = level(put("ridgePlug", "bone"), -2.95, -0.2);
  const drill = new THREE.Group();
  drill.add(turned([[0, -2.5], [0.33, -2.2], [0.39, 0], [0.13, 0.15], [0.13, 0.9], [0.3, 1.0], [0.3, 1.9], [0, 1.9]], steel, 32));
  const flute = new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => { const a = i * 0.28; return new THREE.Vector3(Math.cos(a) * 0.385, -2.15 + i * 0.023, Math.sin(a) * 0.385); }));
  drill.add(new THREE.Mesh(new THREE.TubeGeometry(flute, 240, 0.035, 8), metal)); world.add(drill);
  const implant = put("implant", "metal");
  const cover = turned([[0, 0], [0.34, 0], [0.3, 0.1], [0, 0.14]], gold); world.add(cover);
  const glow = std({ color: "#34d399", emissive: "#10b981", emissiveIntensity: 0.8, transparent: true, depthWrite: false });
  const halo = turned([[0, -2.5], [0.36, -2.4], [0.52, -1.2], [0.52, 0]], glow); halo.castShadow = false; world.add(halo);
  const abutment = turned([[0, 0], [0.33, 0], [0.4, 0.35], [0.33, 0.5], [0.26, 1.15], [0.2, 1.22], [0, 1.22]], gold); world.add(abutment);
  const cap = put("cap", "tooth");
  const TOP = -0.44; // where the top of the implant sits, level with the bone
  return (p, t) => {
    const k = after(p), live = during(p);
    const open = k(1) * (1 - smooth((p - 4) / 0.4)); // folded back to work, closed again to heal
    flap.rotation.x = -open * 1.5; flap.visible = p < 5.1; round.visible = !flap.visible; // later the gum fits round the connector
    takeOut(p < 2 ? 1 : 1 - smooth((p - 2.1) / 0.4));
    drill.visible = live(2);
    drill.position.y = 5 - Math.sin(Math.PI * clamp((p - 2) / 0.9)) * 5.43; drill.rotation.y = -t * 26;
    const inPlace = k(3);
    implant.visible = p >= 3; implant.position.y = TOP + (1 - inPlace) * 3.6; implant.rotation.y = -inPlace * Math.PI * 9;
    cover.visible = p >= 3.75 && p < 5; cover.position.y = TOP + (1 - smooth((p - 3.75) / 0.2)) * 1.2;
    halo.visible = live(4); halo.position.y = TOP; glow.opacity = halo.visible ? 0.16 + 0.14 * Math.sin(t * 3) : 0;
    abutment.visible = p >= 5; abutment.position.y = TOP + (1 - k(5)) * 2.6; abutment.rotation.y = -k(5) * Math.PI * 4;
    cap.visible = p >= 6; cap.position.y = (1 - k(6)) * 3.2;
  };
}

export default function Procedure3D({ kind, onFail }) {
  const host = useRef(null), steps = PROCEDURE_STEPS[kind], n = steps.length;
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(!still);
  const clock = useRef({ p: 0, stopAt: n - 0.001 }), fly = useRef(null), again = useRef(null);
  const [run, setRun] = useState(0); // a new number restarts the movement
  // a step number plays just that step (or shows its result when motion is turned off); Play runs to the end
  const goTo = (i) => { Object.assign(clock.current, { p: still ? i + 0.999 : i + 0.001, stopAt: i + 0.999 }); setStep(i); setPlaying(!still); setRun((r) => r + 1); again.current?.(); };
  const play = () => { if (!playing) { if (clock.current.p >= n - 0.01) { clock.current.p = 0; setStep(0); } clock.current.stopAt = n - 0.001; again.current?.(); } setPlaying(!playing); };

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { onFail?.(); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", `3D picture showing the steps of: ${kind}`);
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.45;
    const sun = new THREE.DirectionalLight("#fff3e2", 1.35); sun.position.set(3.5, 6, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    world.add(sun);
    const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(-6, 2, 3); world.add(rim);
    camera.position.set(2.2, 1.4, 13);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -0.55, 0); controls.enablePan = false; controls.enableDamping = true; controls.minDistance = 6; controls.maxDistance = 20;
    controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1; controls.minPolarAngle = 0.7; controls.maxPolarAngle = 2.1; // the cut face is the front
    let show = null, gone = false;
    new GLTFLoader().load(modelsUrl, (file) => { const parts = {}; file.scene.traverse((o) => { if (o.isMesh) parts[o.name] = o; }); if (!gone) show = build(world, kind, parts); }, undefined, () => !gone && onFail?.());
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -4.45; floor.receiveShadow = true; world.add(floor);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.15); camera.updateProjectionMatrix(); });
    size.observe(el);
    // the camera glides to the part being worked on, unless the person has taken hold of the picture
    let shown = -1, touched = false;
    controls.addEventListener("start", () => { touched = true; gsap.killTweensOf([camera.position, controls.target]); });
    fly.current = (i) => {
      if (i === shown || touched) return;
      const [x, y, far] = VIEW[kind][i], duration = shown < 0 || still ? 0 : 1.3; shown = i;
      gsap.to(controls.target, { x, y, duration, ease: "power3.inOut", overwrite: true });
      gsap.to(camera.position, { x: x + far * 0.17, y: y + far * 0.15, z: far, duration, ease: "power3.inOut", overwrite: true });
    };
    again.current = () => { touched = false; shown = -1; }; // a step button brings the camera back
    // names of the parts, on the middle tooth and around it
    const part = (text, side, x, y) => ({ text, side, at: new THREE.Vector3(x, y, 0.1) });
    const names = () => { const c = clock.current.p; return kind === "Implant"
      ? [part("Gum", -1, -1.6, 0.1), part("Jaw bone", -1, -1.2, -2.9), ...(c >= 3.75 ? [part("Implant", 1, 0.2, -1.5)] : []), ...(c >= 6.75 ? [part("Crown", 1, 0.6, 1)] : [])]
      : [part("Gum", -1, -1.7, -0.3), part("Jaw bone", -1, -1.4, -2.9), ...(kind === "Extraction" ? (c < 2 ? [part("Root", 1, 0.7, -1.8)] : []) : [
        ...(kind === "Crown" && c >= 1 ? (c >= 3.9 ? [part("Crown", 1, 0.8, 1)] : []) : kind === "Root canal" && c >= 6 ? (c >= 6.75 ? [part("Crown", 1, 0.8, 1)] : []) : [part("Enamel", 1, 1.05, 0.9)]),
        part("Dentine", 1, 0.95, -0.1), ...(kind !== "Root canal" || c < 2 ? [part("Nerve", 1, 0.6, -1)] : c >= 4.75 ? [part("Canal filling", 1, 0.6, -1)] : [])])]; };
    const tags = labels(el, camera, names);
    renderer.setAnimationLoop((now) => {
      const p = clock.current.p;
      fly.current(Math.floor(p));
      show?.(p, now / 1000);
      controls.update();
      tags.update();
      renderer.render(world, camera);
    });
    return () => {
      gone = true; tags.remove(); renderer.setAnimationLoop(null); size.disconnect(); controls.dispose(); gsap.killTweensOf([camera.position, controls.target]);
      world.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, [kind, n, onFail, still]);

  // GSAP moves the clock forward; pausing or choosing another step stops the old movement first
  useEffect(() => {
    if (!playing) return undefined;
    const c = clock.current;
    const tween = gsap.to(c, { p: c.stopAt, duration: Math.max(0, c.stopAt - c.p) * SECONDS, ease: "none", onUpdate: () => setStep(Math.floor(c.p)), onComplete: () => setPlaying(false) });
    return () => tween.kill();
  }, [playing, run, n]);

  const btn = (on) => ({ padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600, border: "1px solid #0F766E", background: on ? "#0F766E" : "transparent", color: on ? "#fff" : "inherit", cursor: "pointer" });
  return (
    <div>
      <div style={{ borderRadius: 12, overflow: "hidden", background: "radial-gradient(120% 100% at 50% 20%, #2b4a57 0%, #142129 70%)" }}>
        <div ref={host} style={{ position: "relative", width: "100%", height: "min(480px, 62vh)", touchAction: "none" }} />
      </div>
      <div aria-live="polite" style={{ margin: "10px 0 8px", minHeight: 48 }}><strong>Step {step + 1} of {n}: {steps[step][0]}</strong><div style={{ fontSize: 14, opacity: 0.8 }}>{steps[step][1]}</div></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <button type="button" style={{ ...btn(true), minWidth: 76 }} onClick={play}>{playing ? "Pause" : "Play"}</button>
        {steps.map(([title], i) => <button key={title} type="button" style={btn(i === step)} aria-current={i === step ? "step" : undefined} aria-label={`Step ${i + 1}: ${title}`} title={title} onClick={() => goTo(i)}>{i + 1}</button>)}
      </div>
      <div style={{ fontSize: 12, opacity: 0.65, marginTop: 6 }}>A model to explain the treatment, not this patient's scan. Drag to turn it. Teeth: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), adapted.</div>
    </div>
  );
}
