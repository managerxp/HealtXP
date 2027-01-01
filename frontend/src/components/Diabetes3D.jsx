// Diabetes: how sugar builds up in the blood, and what it harms. The eye, heart and brain are the same models as on their own pages.
// Pancreas, kidney and foot: blender/make_diabetes.py. The blood vessel, the cells and the kidney's filter are made here.
import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import femaleUrl from "../assets/models/body-female.glb?url";
import maleUrl from "../assets/models/body-male.glb?url";
import partsUrl from "../assets/models/diabetes.glb?url";
import kidneyUrl from "../assets/models/kidney-cut.webp";
import { cellShape, halfTube } from "./artery3d";
import { glass, grained, pbr, still, useStage } from "./stage3d";
import { SUGAR, SUGAR_MORE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const OTHER = { eyes: [lazy(() => import("./Eye3D")), "normal", "retinopathy"], heart: [lazy(() => import("./Heart3D")), "normal", "narrowed"], brain: [lazy(() => import("./Brain3D")), "normal", "clot"] };
const v = (x, y, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, lerp } = THREE.MathUtils;
const clamp = (x) => Math.min(1, Math.max(0, x)), part = (x, a, b) => smoothstep(x, a, b);
const odd = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }; // the same "random" number every time
const mesh = (geometry, material, parent, at) => { const m = new THREE.Mesh(geometry, material); if (at) m.position.copy(at); parent.add(m); return m; };
const ball = (r, material, parent, at, fine = 32) => mesh(new THREE.SphereGeometry(r, fine, Math.round(fine * 0.7)), material, parent, at);
const pipe = (points, r, material, parent) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, r, 14), material, parent);

// ---- the whole body, see-through, with the places that are checked
const BODY = {
  female: { url: femaleUrl, middle: -0.6, far: 22, eye: 3.85, feet: [0.85, -5.5, 0.35],
    nerve: [[0.12, -0.3, -0.1], [0.55, -1.2, 0.05], [0.62, -2.8, 0.05], [0.77, -4.5, -0.15], [0.83, -5.3, -0.1], [0.86, -5.5, 0.45]] },
  male: { url: maleUrl, middle: -0.95, far: 24, eye: 4.0, feet: [1.18, -6.1, 0.2],
    nerve: [[0.12, -0.3, -0.1], [0.65, -1.2, 0.05], [0.8, -2.8, 0.1], [0.95, -4.5, -0.3], [1.12, -5.8, -0.4], [1.18, -6.1, 0.3]] },
};
const ORGAN = { pancreas: "#e0a878", heart: "#b8322d", vessels: "#a33030", kidneyL: "#9a4437", kidneyR: "#9a4437", brain: "#d9a0a8" };
function buildBody(at, world, camera, controls, host) {
  let gone = false, ready = false;
  const glow = [], lit = (color) => { const m = pbr({ color, emissive: "#ff9d0a", emissiveIntensity: 0.12 }); glow.push(m); return m; };
  controls.target.set(0, at.middle, 0); camera.position.set(0, at.middle + 0.2, at.far);
  for (const s of [-1, 1]) {
    ball(0.085, pbr({ color: "#f2f6f7" }), world, v(s * 0.19, at.eye, 0.55)); ball(0.04, lit("#2b5d6e"), world, v(s * 0.19, at.eye, 0.625));
    pipe(at.nerve.map(([x, y, z]) => v(x * s, y, z)), 0.03, lit("#f4d35e"), world);
  }
  new GLTFLoader().load(at.url, (file) => {
    if (gone) return;
    const found = []; file.scene.traverse((o) => o.isMesh && found.push(o));
    for (const o of found) {
      if (o.name === "body") mesh(o.geometry, glass(), world).renderOrder = 2;
      else if (ORGAN[o.name]) mesh(o.geometry, o.name === "vessels" ? pbr({ color: ORGAN.vessels }) : lit(ORGAN[o.name]), world);
    }
    ready = true;
  }, undefined, () => !gone && host.dispatchEvent(new Event("lost")));
  const PLACES = [["Brain", 1, 0.25, 4.15], ["Eyes", -1, -0.19, at.eye], ["Heart", 1, 0.3, 1.9], ["Pancreas", -1, -0.05, 0.85], ["Kidneys", 1, 0.47, 0.6], ["Nerves", -1, -at.nerve[2][0], at.nerve[2][1]], ["Feet", 1, at.feet[0], at.feet[1]]];
  const tags = labels(host, camera, () => (ready ? PLACES.map(([text, side, x, y]) => ({ text, side, at: v(x, y, 0.3) })) : []));
  return { set() {}, frame(t) { tags.update(); if (!still()) for (const m of glow) m.emissiveIntensity = 0.2 + 0.14 * Math.sin(t * 2.4); }, stop() { gone = true; tags.remove(); } };
}
const BUILD = { female: (...a) => buildBody(BODY.female, ...a), male: (...a) => buildBody(BODY.male, ...a) };

// ---- the close looks: sugar in the blood, the kidney, the foot
const DOORS = [-3.7, 0, 3.7], FLOW = 0.75, INSIDE = 0.8, CELL = -2.75, LEAVE = 18, STAY = 62;
const WATER = new THREE.CatmullRomCurve3([v(0.05, -1.5), v(0.25, -2.0), v(-0.45, -2.45), v(0.55, -2.95), v(-0.1, -3.4), v(0.1, -4.6)]);

function buildClose(world, camera, controls, host) {
  let topic = "sugar", state = 0, gone = false, ready = false;
  const lost = () => !gone && host.dispatchEvent(new Event("lost"));
  const sugar = new THREE.Group(), kidneys = new THREE.Group(), feet = new THREE.Group(); world.add(sugar, kidneys, feet);
  const k = { open: 1, insulin: 1, full: 0, ill: 0 }; // how far the doors open, insulin, how crowded the blood is, harm to kidney and foot
  const wet = { color: "#fff", vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 };

  // the blood vessel, cut open along its length
  const wall = pbr({ color: "#b4474a", side: THREE.DoubleSide, roughness: 0.45 }), cutWall = pbr({ color: "#dc8f85", side: THREE.DoubleSide }), HALF = 6.4;
  const vessel = new THREE.Group(); vessel.position.y = FLOW; vessel.rotation.z = Math.PI / 2; sugar.add(vessel);
  vessel.add(halfTube([[INSIDE, -HALF], [1.06, -HALF], [1.06, HALF], [INSIDE, HALF], [INSIDE, -HALF]], wall));
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(1.06 - INSIDE, HALF * 2), cutWall, vessel, v(s * (1.06 + INSIDE) / 2, 0, 0.002));
  const spot = new THREE.Object3D(), red = new THREE.InstancedMesh(cellShape().scale(1.7, 1.7, 1.7), pbr({ color: "#c9222a", roughness: 0.35 }), 80); red.frustumCulled = false; sugar.add(red);
  const crystal = new THREE.CylinderGeometry(0.1, 0.1, 0.085, 6); // sugar: a small six-sided grain
  const grains = new THREE.InstancedMesh(crystal, pbr({ color: "#fff6dc", emissive: "#ffcf5a", emissiveIntensity: 0.35, roughness: 0.25 }), LEAVE + STAY); grains.frustumCulled = false; sugar.add(grains);
  const teal = pbr({ color: "#1fb59b", emissive: "#0a5c50", emissiveIntensity: 0.5, roughness: 0.25 });
  const insulin = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 18, 12).scale(1.25, 1, 1), teal, 16); insulin.frustumCulled = false; sugar.add(insulin);
  const vein = pipe([v(-3.1, 2.9, -0.2), v(-3.0, 2.3, 0), v(-3.3, 1.9, 0), v(-3.2, 1.55, 0)], 0.17, pbr({ color: "#b4474a", transparent: true, opacity: 0.55, depthWrite: false }), sugar); vein.renderOrder = 2;
  const drop = new THREE.CatmullRomCurve3([v(-3.1, 2.9, 0), v(-3.0, 2.3, 0.1), v(-3.3, 1.9, 0.1), v(-3.2, 1.2, 0.1)]);

  // body cells, cut open the same way, with doors in their walls
  const box = (x, p) => Math.sign(x) * Math.abs(x) ** p, skin = grained(pbr({ color: "#c76d6b", side: THREE.DoubleSide, roughness: 0.5 }), 3, 0.03), rimSkin = pbr({ color: "#eba79d", roughness: 0.4 });
  const shell = new THREE.SphereGeometry(1, 64, 40, Math.PI, Math.PI), sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i += 1) sp.setXYZ(i, 1.62 * box(sp.getX(i), 0.62), 1.3 * box(sp.getY(i), 0.62), 1.1 * box(sp.getZ(i), 0.75)); shell.computeVertexNormals();
  const outline = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; return v(1.62 * box(Math.cos(a), 0.62), 1.3 * box(Math.sin(a), 0.62)); }), true), 160, 0.085, 10, true);
  const nucleus = grained(pbr({ color: "#7c3f63", roughness: 0.5 }), 6, 0.03), power = [], doorMat = pbr({ color: "#4f8fc4", roughness: 0.3 }), cells = DOORS.map((x) => {
    const g = new THREE.Group(); g.position.set(x, CELL, 0); sugar.add(g); mesh(shell, skin, g); mesh(outline, rimSkin, g); ball(0.42, nucleus, g, v(-0.75, -0.35, -0.35)).scale.set(1.15, 0.9, 0.9);
    for (let i = 0; i < 4; i += 1) { const m = mesh(new THREE.CapsuleGeometry(0.13, 0.32, 6, 14), pbr({ color: "#e0793a", emissive: "#ff8a2a", emissiveIntensity: 0 }), g, v([0.1, 0.75, 0.9, -0.05][i], [-0.75, -0.2, -0.85, 0.05][i], -0.45)); m.rotation.z = i * 1.1 + 0.5; power.push(m.material); }
    const posts = [-1, 1].map((s) => mesh(new THREE.CapsuleGeometry(0.13, 0.42, 8, 18), doorMat, g, v(s * 0.13, 1.3, 0.08)));
    const fork = new THREE.Group(); fork.position.set(-0.72, 1.34, 0.08); g.add(fork); mesh(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), doorMat, fork); for (const s of [-1, 1]) { const m = mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 12), doorMat, fork, v(s * 0.1, 0.28, 0)); m.rotation.z = -s * 0.7; }
    return { posts, key: ball(0.13, teal, g, v(-0.72, 1.82, 0.08), 20) };
  });
  const gland = new THREE.Group(); gland.position.set(-2.1, 3.3, 0); gland.scale.setScalar(0.31); sugar.add(gland);

  // the kidney, and one of its filters much enlarged
  const organ = new THREE.Group(); kidneys.add(organ);
  const picture = new THREE.TextureLoader().load(kidneyUrl, undefined, undefined, lost); picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = 8;
  const face = mesh(new THREE.PlaneGeometry(7, 12.2), pbr({ color: "#e2c6be", map: picture, alphaTest: 0.02, alphaToCoverage: true, roughness: 0.75, clearcoat: 0.1, side: THREE.DoubleSide }), organ, v(-0.1, 0, 0.02)); face.visible = false;
  const filter = new THREE.Group(); kidneys.add(filter);
  const bowl = pbr({ color: "#d99a86", side: THREE.DoubleSide, roughness: 0.45 }); mesh(new THREE.SphereGeometry(1.62, 56, 40, Math.PI, Math.PI), bowl, filter); mesh(new THREE.TorusGeometry(1.62, 0.075, 12, 90), pbr({ color: "#f0c0ae" }), filter);
  const urineWay = mesh(new THREE.TubeGeometry(WATER, 90, 0.26, 18), pbr({ color: "#e8b49a", transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.3 }), filter); urineWay.renderOrder = 3;
  const artery = pbr({ color: "#b8322d" }); pipe([v(-2.2, 2.75, -0.3), v(-1.3, 2.35, -0.2), v(-0.5, 1.75, 0), v(-0.12, 1.0, 0)], 0.2, artery, filter); pipe([v(0.12, 1.0, 0), v(0.5, 1.75, 0), v(1.25, 2.2, -0.2), v(2.0, 2.3, -0.3)], 0.15, artery, filter);
  const tuft = new THREE.Group(); filter.add(tuft); const good = new THREE.Color("#c9403c"), bad = new THREE.Color("#c99a86"), hair = pbr({ color: "#c9403c", roughness: 0.35 });
  for (let i = 0; i < 9; i += 1) { // each loop of fine vessel leaves the top, coils and comes back
    const a = i * 2.39996, y = 0.45 - (i / 8) * 1.35, r = Math.sqrt(Math.max(0.05, 1 - y * y)), out = v(Math.cos(a) * r, y, Math.sin(a) * r), one = out.clone().cross(v(0.3, 1, 0.2)).normalize(), two = out.clone().cross(one);
    const points = Array.from({ length: 26 }, (_, j) => { const t = j / 26, far = Math.sin(t * Math.PI), turn = t * Math.PI * 7 + i; return v(0, 0.95 * (1 - far)).addScaledVector(out, far * 0.84).addScaledVector(one, Math.cos(turn) * 0.27 * far).addScaledVector(two, Math.sin(turn) * 0.27 * far); });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 150, 0.105, 9, true), hair, tuft);
  }
  const scar = grained(pbr({ color: "#e3c3a6", roughness: 0.6 }), 7, 0.04), scars = [[0.35, 0.1, 0.72, 0.4], [-0.5, -0.3, 0.6, 0.36], [0.15, -0.75, 0.5, 0.34], [-0.25, 0.5, 0.62, 0.3], [0.75, -0.35, 0.35, 0.3]].map(([x, y, z, r]) => { const m = ball(r, scar, filter, v(x, y, z), 28); m.userData.r = r; return m; });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 14, 10), pbr({ color: "#9fdcf0", roughness: 0.1, emissive: "#2f8fb0", emissiveIntensity: 0.4 }), 46), protein = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.125, 2), pbr({ color: "#f2b632", emissive: "#8a5200", emissiveIntensity: 0.35, roughness: 0.35 }), 14);
  for (const m of [drops, protein]) { m.frustumCulled = false; filter.add(m); }
  const seat = ball(0.13, pbr({ color: "#ffb640", emissive: "#ff9d0a", emissiveIntensity: 0.6 }), kidneys, null, 20), guide = new THREE.MeshBasicMaterial({ color: "#7fa9b5" }); // where the enlarged filter sits
  const guides = [0, 1].map(() => mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), guide, kidneys)); let tall = null;
  const arrange = (now) => { // on a phone the filter goes below the kidney, not beside it
    if (now === tall) return; tall = now;
    organ.position.set(...(tall ? [0.7, 3.1, 0] : [-1.75, 0.1, 0])); organ.scale.setScalar(tall ? 0.52 : 0.6); filter.position.set(...(tall ? [-0.6, -2.5, 0.4] : [3.35, 0.9, 0.4])); filter.scale.setScalar(tall ? 0.9 : 1);
    seat.position.copy(organ.position).add((tall ? v(1.0, -5.2, 0.15) : v(2.75, 2.33, 0.15)).multiplyScalar(organ.scale.x));
    guides.forEach((m, i) => { const s = i ? 1 : -1, to = filter.position.clone().add(tall ? v(i ? 1.25 : 0.2, i ? 0.75 : 1.5) : v(-0.75, s * 1.45)), d = to.clone().sub(seat.position); m.scale.y = d.length(); m.position.copy(seat.position).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(v(0, 1), d.normalize()); });
  };

  // the foot from below
  const sole = new THREE.Group(); sole.scale.setScalar(0.385); sole.position.y = 0.55; feet.add(sole);
  // feeling runs from the toes to the heel; when nerves are harmed it fades from the toes first
  const line = (color, light, harm) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ill: { value: 0 }, t: { value: 0 }, colour: { value: new THREE.Color(color) }, light: { value: light }, harm: { value: harm } },
    vertexShader: "varying float y; void main(){ y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float ill, t, light, harm; uniform vec3 colour; varying float y;
      void main(){ float left = 1.0 - ill * harm * smoothstep(-5.5, 3.5, y); float run = pow(0.5 + 0.5 * sin(y * 0.9 + t), 10.0) * light;
        gl_FragColor = vec4(mix(vec3(0.42), colour, left) * (1.0 + run * 0.5 * left) + run * 0.35 * left, 0.25 + 0.7 * left); #include <colorspace_fragment>
      }`.replace("; #include", ";\n#include") });
  const nerves = line("#ffd23c", 1, 1), blood = line("#c2282c", 0, 0.7); let sore = null;

  new GLTFLoader().load(partsUrl, (file) => {
    if (gone) return;
    const g = {}; file.scene.traverse((o) => { if (o.isMesh) g[o.name] = o.geometry; });
    mesh(g.pancreas, grained(pbr({ ...wet, color: "#f0cfc6" }), 5, 0.005), gland);
    const flesh = grained(pbr({ ...wet, color: "#e8cfc8" }), 5, 0.008); for (const n of ["kidney", "artery", "vein", "ureter"]) mesh(g[n], flesh, organ); face.visible = true;
    mesh(g.foot, grained(pbr({ ...wet, color: "#dcc0b4", roughness: 0.6, clearcoat: 0.08 }), 9, 0.004), sole);
    mesh(g.arteries, blood, sole).renderOrder = 3; mesh(g.nerves, nerves, sole).renderOrder = 4;
    sore = mesh(g.sore, grained(pbr({ ...wet, roughness: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 8, 0.012), sole); sore.renderOrder = 5;
    ready = true;
  }, undefined, lost);

  const tag = (text, side, at, hot) => ({ text, side, at, hot }), on = (o, p) => o.localToWorld(p.clone());
  const tags = labels(host, camera, () => {
    if (!ready) return [];
    if (topic === "sugar") return [tag("Pancreas", -1, v(-3.4, 3.35, 0.4)), ...(state === 1 ? [tag("No insulin", 1, v(-2.9, 2.2, 0.2), true)] : [tag("Insulin", 1, v(-2.95, 2.25, 0.2))]), tag(state ? "Sugar stays in blood" : "Sugar in blood", 1, v(2.6, 1.2, 0), state > 0), tag(["Door open", "Door shut", "Door barely opens"][state], -1, v(-3.85, CELL + 1.35, 0.1), true), tag("Body cell", 1, v(4.4, CELL - 0.5, 0))];
    if (topic === "kidneys") return [tag("Kidney", -1, on(organ, v(-1.9, 3.8, 0.1))), tag("Urine tube", -1, on(organ, v(-3.7, -4.6, 0.1))), tag(state ? "Scarred filter" : "One tiny filter", 1, on(filter, v(1.1, 0.6, 0.4)), true), tag(state ? "Protein leaks out" : "Urine", 1, on(filter, WATER.getPointAt(0.5)), state > 0)];
    return [tag(state ? "Feeling lost" : "Nerves feel", 1, on(sole, v(0.5, 8.2, 0.5)), state > 0), tag(state ? "Less blood" : "Blood flow", -1, on(sole, v(-2.1, -0.9, 0.6))), ...(state ? [tag("Open sore", 1, on(sole, v(2.0, 3.5, 0.9)), true)] : [])];
  });

  const place = (m, i, p, size, spin) => { spot.position.copy(p); spot.rotation.set(spin, spin * 1.7, 0); spot.scale.setScalar(Math.max(0.0001, size)); spot.updateMatrix(); m.setMatrixAt(i, spot.matrix); };
  const p = v(0, 0), q = v(0, 0);
  const ends = (x) => part(HALF - Math.abs(x), 0.1, 0.5); // nothing floats out of the cut ends
  const inVessel = (i, x, wide = 0.62) => { const a = Math.PI + odd(i, 1) * Math.PI, r = Math.sqrt(odd(i, 2)) * wide; return q.set(x, FLOW + Math.cos(a) * r, Math.sin(a) * r * 0.9); };
  return {
    set([name, n]) {
      const moved = name !== topic; topic = name; state = n;
      const to = { open: [1, 0, 0.22][n], insulin: [1, 0, 1][n], full: n ? 1 : 0, ill: n ? 1 : 0 };
      if (moved || still()) { gsap.killTweensOf(k); Object.assign(k, to); } else gsap.to(k, { ...to, duration: 1.4, ease: "power2.inOut", overwrite: true });
    },
    frame(now) {
      const t = still() ? 3.3 : now;
      sugar.visible = topic === "sugar"; kidneys.visible = topic === "kidneys"; feet.visible = topic === "feet";
      if (sugar.visible) {
        for (let i = 0; i < 80; i += 1) { const x = ((odd(i, 3) + t * 0.05) % 1) * 2 * HALF - HALF; place(red, i, inVessel(i, x), ends(x), i + t * 0.5); }
        for (let i = 0; i < STAY; i += 1) { const x = ((odd(i, 4) + t * 0.05) % 1) * 2 * HALF - HALF; place(grains, LEAVE + i, inVessel(i + 200, x).add(p.set(0, 0, 0.12)), ends(x) * part(k.full * STAY - i + 9, 0, 3) * 1.1, i + t); }
        for (let i = 0; i < LEAVE; i += 1) {
          const door = DOORS[i % 3], u = (odd(i, 5) + t * 0.075) % 1, goes = part(k.open * LEAVE - i, 0, 1), swim = inVessel(i + 400, u * 2 * HALF - HALF); p.copy(swim); p.z += 0.12;
          let size = 1.1 * ends(swim.x);
          if (goes > 0) { // along the blood, through the door, and used up inside
            const along = part(u, 0, 0.45), down = clamp((u - 0.45) / 0.33), into = clamp((u - 0.78) / 0.22), y = lerp(swim.y, CELL + 1.3, down);
            swim.set(lerp(-HALF, door, along), into > 0 ? CELL + 1.3 - into * 1.7 : y, lerp(swim.z * (1 - down) + 0.12, -0.4, into)); swim.x += into * (odd(i, 6) - 0.3) * 1.2; p.lerp(swim, goes); size = lerp(size, size * (1 - part(into, 0.55, 1)), goes);
          } else size *= k.full;
          place(grains, i, p, size, i + t);
        }
        for (let i = 0; i < 16; i += 1) { const u = (i / 16 + t * 0.06) % 1; if (u < 0.35) drop.getPointAt(u / 0.35, p); else p.copy(inVessel(i + 600, lerp(-3.2, 4.6, (u - 0.35) / 0.65))).lerp(drop.getPointAt(1, v(0, 0)), 1 - part(u, 0.35, 0.45)).add(v(0, 0, 0.2)); place(insulin, i, p, k.insulin * (1 - part(u, 0.93, 1)), i); }
        red.instanceMatrix.needsUpdate = grains.instanceMatrix.needsUpdate = insulin.instanceMatrix.needsUpdate = true;
        for (const { posts, key } of cells) { posts.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.135 + 0.14 * k.open); }); key.scale.setScalar(Math.max(0.001, k.insulin)); }
        for (const m of power) m.emissiveIntensity = k.open * (0.45 + 0.2 * Math.sin(t * 2));
      } else if (kidneys.visible) {
        arrange(camera.aspect < 1.25);
        hair.color.lerpColors(good, bad, k.ill * 0.6); tuft.scale.setScalar(1 - 0.06 * k.ill + (still() ? 0 : 0.012 * Math.sin(t * 6))); for (const m of scars) m.scale.setScalar(Math.max(0.001, k.ill));
        const escape = (i, u) => { const a = odd(i, 7) * Math.PI * 2, r = lerp(0.95, 1.38, part(u, 0, 0.25)); q.set(Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.35); if (u > 0.25) { const s = part(u, 0.25, 0.5); q.lerp(WATER.getPointAt(0, v(0, 0)), s); if (u > 0.5) WATER.getPointAt((u - 0.5) * 2, q); } q.z += 0.05 * Math.sin(i); return q; };
        for (let i = 0; i < 46; i += 1) { const u = (i / 46 + t * 0.07) % 1; place(drops, i, escape(i, u), Math.min(1, u * 12) * (1 - part(u, 0.95, 1)) * (1 - 0.25 * k.ill), 0); }
        for (let i = 0; i < 14; i += 1) { const u = (i / 14 + t * 0.055) % 1, a = i * 2.4 + t * 0.25, r = 0.85 * Math.sqrt(odd(i, 8)); p.set(Math.cos(a) * r, Math.sin(a) * r - 0.1, 1.06 - r * 0.45); const leak = i % 3 ? k.ill : 0; if (leak > 0) p.lerp(escape(i + 70, u), leak); place(protein, i, p, leak > 0.5 ? 1 - part(u, 0.95, 1) : 1, i + t); }
        drops.instanceMatrix.needsUpdate = protein.instanceMatrix.needsUpdate = true;
      } else {
        nerves.uniforms.ill.value = blood.uniforms.ill.value = k.ill; nerves.uniforms.t.value = still() ? 0 : t * 3; if (sore) { sore.visible = k.ill > 0.01; sore.material.opacity = k.ill; }
        sole.rotation.y = still() ? -0.12 : -0.12 + 0.16 * Math.sin(t * 0.5);
      }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf(k); picture.dispose(); tags.remove(); },
  };
}

function Stage({ build, value, distance, label }) {
  const [lost, setLost] = useState(false), { host, failed } = useStage(build, value, { distance, prepare: true });
  useEffect(() => { const el = host.current, on = () => setLost(true); el?.addEventListener("lost", on); return () => el?.removeEventListener("lost", on); }, [host]);
  return <>{(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}<div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={label} /></>;
}

export default function Diabetes3D({ gender }) {
  const [topic, setTopic] = useState("sugar"), [n, setN] = useState(0), more = SUGAR_MORE[topic], [Other, ...shows] = OTHER[topic] || [];
  const value = useMemo(() => [topic, n], [topic, n]), label = `3D picture: ${SUGAR[topic][0]}${more ? `, ${more[n][0]}` : ""}`;
  return (
    <div>
      {Other ? <Suspense fallback={<div className="ex-stage" />}><Other only={shows[n]} /></Suspense>
        : topic === "whole" ? <Stage key="whole" build={/^m/i.test(gender || "") ? BUILD.male : BUILD.female} value={topic} distance={22} label={label} />
          : <Stage key="close" build={buildClose} value={value} distance={17} label={label} />}
      <div className="ex-chips" role="group" aria-label="What to look at">{Object.entries(SUGAR).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === topic} onClick={() => { setTopic(key); setN(0); }}>{title}</button>)}</div>
      {more && <div className="ex-chips" role="group" aria-label={`${SUGAR[topic][0]}: compare`}>{more.map(([title], i) => <button type="button" key={title} aria-pressed={i === n} onClick={() => setN(i)}>{title}</button>)}</div>}
      <div aria-live="polite" className="ex-text"><strong>{SUGAR[topic][0]}</strong><p>{SUGAR[topic][1]}</p>{more && <p><strong>{more[n][0]}:</strong> {more[n][1]}</p>}</div>
      <p className="ex-note">A picture to explain what diabetes can do, not this patient&apos;s condition. Sugar, cells and filters are shown much larger than life. Good control of sugar and blood pressure lowers these risks. Anatomy: HuBMAP Human Reference Atlas and BodyParts3D, © The Database Center for Life Science (both CC BY 4.0), adapted; the kidney, the foot and the close-up views are drawn.</p>
    </div>
  );
}
