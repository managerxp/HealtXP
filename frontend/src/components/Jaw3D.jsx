// The adult mouth in 3D: real teeth with their roots, gums, tongue and jaw bones (blender/make_mouth.py).
// The patient's right is on the left of the screen, as in the flat chart.
import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { pbr, still, useStage } from "./stage3d";
import mouthUrl from "../assets/models/mouth.glb?url";
import "./Explain.css";

const HINGE = new THREE.Vector3(0, 5.5, -6.9); // the jaw joint, just in front of the ear
const OPEN = 0.36; // radians when fully open, about 35 mm between the front teeth
// where the camera sits: the whole mouth from the front, or one arch from its biting side
const VIEWS = { both: [-2.6, 1.3, 13.8], far: [-3.4, 1.6, 18], lower: [0, 15.5, 6.5], upper: [0, -15.5, 6.5] };

// fine surface detail, worked out in the shader so the model file stays small
function grained(material, size, depth) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vSpot;
      float hash3(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float grain3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { float h = grain3(vSpot * ${size.toFixed(1)}) * ${depth.toFixed(4)};
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
  material.customProgramCacheKey = () => `grain${size}-${depth}`;
  return material;
}

function numberSprite(n) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const d = c.getContext("2d");
  d.fillStyle = "#ffffff"; d.font = "600 34px system-ui, sans-serif"; d.textAlign = "center"; d.textBaseline = "middle";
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
  const fixture = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.1, 24), metal); core.position.y = -0.55; fixture.add(core);
  for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.22 - i * 0.009, 0.028, 8, 32), metal); t.rotation.x = Math.PI / 2; t.position.y = -0.1 - i * 0.11; fixture.add(t); }
  const abutment = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.55, 24), gold); abutment.position.y = 0.27;
  const screw = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 6), metal); head.position.y = 0.5; screw.add(head);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 16), metal); pin.position.y = 0.1; screw.add(pin);
  return [{ part: fixture, lift: 1.25 }, { part: abutment, lift: 1.7 }, { part: screw, lift: 2.45 }];
}

// the same tooth without its root, for an implant and for when the gum hides the root anyway
function crownOnly(whole, axis) {
  const p = whole.attributes.position, i = whole.index.array, keep = [], v = new THREE.Vector3();
  const above = (k) => v.fromBufferAttribute(p, k).dot(axis) > -0.36;
  for (let k = 0; k < i.length; k += 3) if (above(i[k]) || above(i[k + 1]) || above(i[k + 2])) keep.push(i[k], i[k + 1], i[k + 2]);
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(whole.attributes)) g.setAttribute(name, whole.attributes[name]);
  g.setIndex(keep);
  return g;
}

function build(world, camera, controls, host) {
  const calm = still(), canvas = host.querySelector("canvas");
  canvas.setAttribute("aria-label", "3D picture of the teeth and gums. Choose a tooth with the list beside it.");
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0; controls.maxPolarAngle = Math.PI;
  controls.enableZoom = true; controls.minDistance = 7; controls.maxDistance = 30;
  camera.position.set(...VIEWS.both);
  world.environmentIntensity = 0.38; world.children.find((x) => x.isDirectionalLight).intensity = 1.15; // enamel is bright already
  const low = new THREE.DirectionalLight("#ffe9dc", 0.5); low.position.set(-3, -8, 6); world.add(low); // or the upper teeth look grey from below
  const rim = new THREE.DirectionalLight("#cfe6ff", 0.8); rim.position.set(-7, 5, -5); world.add(rim);

  const mouth = new THREE.Group(), jaws = [new THREE.Group(), new THREE.Group()], all = new Map(), layers = { gum: [], bone: [] }, numbers = [];
  mouth.add(...jaws); world.add(mouth);
  let want = {}, was = {}, swing = 0, seen = performance.now() / 1000, gone = false;
  const idle = { much: 0 }; // how much of the slow idle turn is showing
  const fly = (to, look, seconds = 1.1) => {
    gsap.killTweensOf([camera.position, controls.target]);
    const how = { duration: calm ? 0 : seconds, ease: "power3.inOut" };
    gsap.to(camera.position, { x: to[0], y: to[1], z: to[2], ...how }); gsap.to(controls.target, { x: look[0], y: look[1], z: look[2], ...how });
  };
  const rest = (after) => { if (!calm) gsap.to(idle, { much: 1, duration: 2.5, delay: after, ease: "sine.inOut", overwrite: true }); };
  controls.addEventListener("start", () => { gsap.killTweensOf([camera.position, controls.target, mouth.rotation]); gsap.to(idle, { much: 0, duration: 0.3, overwrite: true }); });
  controls.addEventListener("end", () => rest(4));

  // the look of each layer: gums as in life, the bare bone, or see-through bone with the roots inside
  const dress = () => {
    const roots = want.layer === "roots", bone = want.layer !== "gums";
    layers.gum.forEach((m) => { m.visible = !bone; });
    layers.bone.forEach((m) => {
      m.visible = bone;
      if (m.material.transparent !== roots) { m.material.transparent = roots; m.material.depthWrite = !roots; m.material.needsUpdate = true; }
      m.material.opacity = roots ? 0.2 : 1;
    });
    const chart = new Map(want.teeth.map((t) => [t.tooth, t.condition]));
    for (const [n, t] of all) {
      const c = chart.get(n), lost = c === "missing" || c === "extracted";
      t.implant = c === "implant";
      t.mesh.geometry = t.implant || !bone ? t.crown : t.whole;
      t.enamel.color.set(c && c !== "healthy" && !t.implant && !lost ? want.colours[c] : "#ffffff");
      t.enamel.opacity = lost ? 0.14 : 1; t.enamel.depthWrite = !lost;
      if (t.enamel.transparent !== lost) { t.enamel.transparent = lost; t.enamel.needsUpdate = true; } // see-through only for a missing tooth
      t.parts.forEach((x) => { x.part.visible = t.implant; });
    }
    low.intensity = want.arch === "upper" ? 1.5 : 0.5;
    jaws[0].visible = want.arch !== "lower"; jaws[1].visible = want.arch !== "upper";
    numbers.forEach((s) => { s.visible = want.arch !== "both"; }); // numbers pile up seen from the front
  };

  new GLTFLoader().load(mouthUrl, (file) => {
    if (gone) return;
    const looks = {
      gum: grained(pbr({ vertexColors: true, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color("#ff9d95"), sheenRoughness: 0.5 }), 9, 0.012),
      tongue: grained(pbr({ vertexColors: true, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color("#ffa79f") }), 16, 0.012),
      bone: grained(pbr({ vertexColors: true, roughness: 0.72, clearcoat: 0, side: THREE.DoubleSide }), 7, 0.012),
    };
    for (const o of [...file.scene.children]) {
      const n = Number(o.name.slice(1)), jaw = jaws[n ? (n < 30 ? 0 : 1) : o.name.endsWith("Upper") ? 0 : 1];
      if (!n) {
        const kind = o.name.startsWith("bone") ? "bone" : o.name === "tongue" ? "tongue" : "gum";
        o.material = kind === "bone" ? looks.bone.clone() : looks[kind];
        if (kind === "bone") { o.material.onBeforeCompile = looks.bone.onBeforeCompile; o.material.customProgramCacheKey = looks.bone.customProgramCacheKey; }
        layers[kind === "bone" ? "bone" : "gum"].push(o); jaw.add(o); continue;
      }
      const axis = new THREE.Vector3(...o.userData.axis).normalize(), at = o.position.clone();
      const enamel = pbr({ vertexColors: true, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08, ior: 1.6, side: THREE.DoubleSide });
      const post = new THREE.Group(), parts = implantParts(); post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      parts.forEach((x) => { x.part.visible = false; x.part.traverse((m) => { m.userData.tooth = n; }); post.add(x.part); });
      const root = new THREE.Group(); root.position.copy(at); o.position.set(0, 0, 0); o.material = enamel; o.userData.tooth = n; root.add(o, post); jaw.add(root);
      const out = new THREE.Vector3(at.x, 0, at.z + 3).normalize();
      const label = numberSprite(n); label.position.copy(at).addScaledVector(out, 1.1).addScaledVector(axis, 0.6); jaw.add(label); numbers.push(label);
      all.set(n, { mesh: o, whole: o.geometry, crown: crownOnly(o.geometry, axis), enamel, parts, axis, at, out, lift: 0 });
    }
    if (want.teeth) dress();
    if (!calm) gsap.from(mouth.rotation, { y: -1.15, duration: 2.6, ease: "power3.out" }); // one turn as it arrives
    rest(2.8);
  }, undefined, () => host.dispatchEvent(new Event("lost")));

  const ray = new THREE.Raycaster(), point = new THREE.Vector2();
  let from = null, tapped = false;
  canvas.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5) return; // that was a turn, not a tap
    const r = canvas.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(point, camera);
    const hit = ray.intersectObjects(jaws.filter((j) => j.visible), true).find((h) => h.object.userData.tooth && h.object.visible && h.object.parent.visible);
    if (hit) { tapped = true; want.onPick(hit.object.userData.tooth); }
  });

  return {
    frame(t) {
      const dt = Math.min(0.05, t - seen); seen = t;
      if (!want.teeth) return;
      const ease = calm ? 1 : 1 - Math.exp(-dt * 6), both = want.arch === "both", chew = want.chewing && both;
      const to = !both ? 0 : chew ? (0.3 * (1 - Math.cos(t * 4.2))) / 2 : want.mouthOpen;
      swing += (to - swing) * (chew ? 1 : ease);
      // the lower jaw swings from its joint, as it does in life
      const a = swing * OPEN, y = -HINGE.y, z = -HINGE.z;
      jaws[1].rotation.x = a;
      jaws[1].position.set(chew ? Math.sin(t * 2.1) * 0.14 : jaws[1].position.x * (1 - ease), HINGE.y + y * Math.cos(a) - z * Math.sin(a), HINGE.z + y * Math.sin(a) + z * Math.cos(a));
      mouth.position.y += ((both ? swing * 1.35 : 0) - mouth.position.y) * (chew ? 0.1 : ease); // keeps the open mouth in the middle, and all of it in the picture
      mouth.scale.setScalar(1 - 0.2 * Math.max(0, swing - 0.2));
      if (!gsap.isTweening(mouth.rotation)) mouth.rotation.y = both ? Math.sin(t * 0.45) * 0.13 * idle.much : mouth.rotation.y * (1 - ease);
      for (const [n, tooth] of all) {
        const picked = n === want.selected;
        tooth.lift += ((tooth.implant && picked ? want.apart : 0) - tooth.lift) * ease;
        tooth.parts.forEach((x) => { x.part.position.y = tooth.lift * x.lift; });
        tooth.mesh.position.copy(tooth.axis).multiplyScalar(tooth.lift * 3.2);
        tooth.enamel.emissive.set(picked ? "#0f766e" : "#000000");
        tooth.enamel.emissiveIntensity = calm ? 0.45 : 0.4 + 0.12 * Math.sin(t * 2.2);
      }
    },
    set(value) {
      was = want; want = value;
      dress();
      if (was.teeth && (was.arch !== want.arch || (was.layer === "gums") !== (want.layer === "gums"))) fly(VIEWS[want.arch === "both" && want.layer !== "gums" ? "far" : want.arch], [0, 0, 0]);
      else if (was.teeth && was.selected !== want.selected && want.arch === "both" && !tapped && all.has(want.selected)) { // chosen from the list: bring it into view
        const t = all.get(want.selected), side = t.out;
        fly([side.x * 13, t.at.y + 1.5, side.z * 13 + 1], [t.at.x * 0.5, t.at.y * 0.5 + swing * 1.35, t.at.z * 0.4]);
      }
      tapped = false;
    },
    stop() { gone = true; gsap.killTweensOf([idle, camera.position, controls.target, mouth.rotation]); all.forEach((t) => { t.crown.dispose(); t.whole.dispose(); }); numbers.forEach((s) => s.material.map.dispose()); },
  };
}

export default function Jaw3D({ teeth, colours, selected, apart, mouthOpen, arch, chewing, layer = "gums", onPick, onFail }) {
  const { host, failed } = useStage(build, { teeth, colours, selected, apart, mouthOpen, arch, chewing, layer, onPick });
  const fail = useRef(onFail); fail.current = onFail;
  useEffect(() => { if (failed) fail.current?.(); }, [failed]);
  useEffect(() => { const el = host.current, lost = () => fail.current?.(); el?.addEventListener("lost", lost); return () => el?.removeEventListener("lost", lost); }, [host]);
  return <div ref={host} className="ex-stage" style={{ height: 460, touchAction: "none" }} />;
}
