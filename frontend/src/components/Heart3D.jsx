// A beating heart to explain with: from outside, opened to show the chambers, and what common conditions change.
// Shapes: HuBMAP (blender/make_heart.py). The beat, the blood and the enlarged artery are worked out here.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/heart.glb?url";
import { pbr, still, useStage } from "./stage3d";
import { HEART } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
// places inside the model, printed by make_heart.py
const MITRAL = v(-0.23, -0.63, -0.53), TRICUSPID = v(-1.03, -1.44, 0.8), LA = v(-0.97, 0.9, -0.96), RA = v(-2.21, -0.6, 0.06), LV = v(1.35, -1.05, 0.2), RV = v(0.5, -1.75, 1.6);
const AORTIC = v(-0.75, 0.49, 0.3), PULMONARY = v(-0.55, 1.44, 1.45), AXIS = v(0.878, -0.268, 0.398), FACING = v(-0.039, 0.583, 0.812).normalize(), APEX = v(3.59, -1.8, 1.2);
const SUPPLY = v(2.15, -1.2, 1.9); // the muscle fed by the far end of the front artery
const POSE = { shut: new THREE.Quaternion(), open: new THREE.Quaternion().setFromUnitVectors(FACING, v(0, 0.12, 1).normalize()) };

// how each condition differs: open = cut open, art = the enlarged artery, sick = harm to the muscle, squeeze = strength of the beat
const BASE = { open: 0, art: 0, plaque: 0, clot: 0, stent: 0, sick: 0, dead: 0, squeeze: 1, wide: 0 };
const STATE = {
  normal: {}, inside: { open: 1 }, narrowed: { art: 1, plaque: 1, sick: 0.55 }, attack: { art: 1, plaque: 1, clot: 1, sick: 1, dead: 1, squeeze: 0.8 },
  stent: { art: 1, plaque: 0.3, stent: 1 }, rhythm: { open: 1 }, weak: { open: 1, squeeze: 0.34, wide: 1 },
};

const moving = { uV: { value: 0 }, uA: { value: 0 }, uWide: { value: 0 }, uSick: { value: 0 }, uDead: { value: 0 } };
const at3 = (p) => `vec3(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`;
// every part bends by the same rule of place, so arteries, valves and strings stay on the muscle as it squeezes
const BEAT = `
  uniform float uV, uA, uWide, uSick, uDead; varying float vSick;
  vec3 beat(vec3 p) {
    vec3 q = p - ${at3(MITRAL)}; float l = dot(q, ${at3(AXIS)}); vec3 r = q - ${at3(AXIS)} * l;
    float w = smoothstep(-0.7, 1.3, l + 0.25 * q.z), near = exp(-dot(r, r) / 2.6);
    vec3 s = p - ${at3(SUPPLY)}; vSick = uSick * smoothstep(2.3, 1.0, length(s * vec3(0.8, 1.0, 1.0)));
    float pull = uV * (1.0 - 0.8 * uDead * vSick);
    vec3 o = p - r * w * pull * (0.05 + 0.3 * near) - ${at3(AXIS)} * l * w * pull * 0.07 + (r * 0.15 + ${at3(AXIS)} * l * 0.03) * w * uWide;
    vec3 a = p - ${at3(LA)}, b = p - ${at3(RA)};
    return o - (a * exp(-dot(a, a) / 3.0) + b * exp(-dot(b, b) / 3.0)) * (1.0 - w) * uA * 0.16;
  }`;

// the cut surface: meat with faint fibres, worked out per point so the flat face has no seams
const CUT = `float cutFace = 1.0 - smoothstep(0.02, 0.05, abs(dot(vRest - ${at3(APEX)}, ${at3(FACING)}) + 0.125));`;
function alive(material, valve, opened) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, moving, valve ? { uShut: valve.shut } : {});
    const leaf = valve ? `uniform float uShut;
      vec3 leaf(vec3 p) { vec3 q = p - ${at3(valve.at)}; float t = dot(q, ${at3(valve.way)}); vec3 r = q - ${at3(valve.way)} * t;
        return p - r * uShut * ${valve.much.toFixed(2)} * smoothstep(${valve.from.toFixed(2)}, ${valve.to.toFixed(2)}, t) * (1.0 - smoothstep(${valve.to.toFixed(2)} + 0.05, ${valve.to.toFixed(2)} + 1.3, t)); }` : "vec3 leaf(vec3 p) { return p; }";
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest;\n${BEAT}\n${leaf}`).replace("#include <begin_vertex>", "vRest = position; vec3 transformed = beat(leaf(position));");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uDead; varying float vSick; varying vec3 vRest;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.30, 0.15, 0.17), vec3(0.07, 0.022, 0.045), uDead), vSick * 0.85);");
    if (opened) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${CUT}
      float d = length((vRest - ${at3(LV)}) * vec3(0.75, 1.0, 1.0)), grain = sin(d * 15.0 + 1.6 * sin(vRest.x * 2.3 + vRest.y * 3.1) + 0.8 * sin(vRest.x * 7.0 - vRest.z * 5.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.215, 0.024, 0.02) * (1.0 + 0.09 * grain), cutFace);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * uWorld * vec4(${at3(FACING)}, 0.0)).xyz), cutFace));`)
      .replace("#include <common>", "#include <common>\nuniform mat4 uWorld;");
    if (opened) s.uniforms.uWorld = opened;
  };
  material.customProgramCacheKey = () => `beat${valve ? valve.key : ""}${opened ? "open" : ""}`;
  return material;
}

const LONG = 3.7, WALL = 0.82, ROOM = 0.58; // the enlarged piece of artery: length, outside, inside
const bulge = (y, much) => much * 0.43 * Math.exp(-((y / 0.62) ** 2));
const halfTube = (profile, material, segments = 48) => new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, Math.PI / 2, Math.PI), material);

function build(world, camera, controls, host) {
  const calm = still(), heart = new THREE.Group(), k = { ...BASE }, parts = {};
  world.add(heart); world.environmentIntensity = 0.42;
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.9); rim.position.set(-6, 3, -3); world.add(rim);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.5; controls.maxPolarAngle = 2.6;
  let name = "normal", gone = false, tween;
  const cut = new THREE.Plane();
  const shut = { mitral: { value: 0 }, tricuspid: { value: 0 }, aortic: { value: 1 }, pulmonary: { value: 1 } };
  const VALVES = { mitral: [MITRAL, AXIS.clone().normalize(), 0.62], tricuspid: [TRICUSPID, v(0.85, -0.1, 0.5).normalize(), 0.55], aortic: [AORTIC, v(-0.35, 0.9, 0.2).normalize(), 0.7], pulmonary: [PULMONARY, v(-0.1, 0.95, -0.3).normalize(), 0.7] };

  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const meshes = {}; file.scene.traverse((o) => { if (o.isMesh) meshes[o.name] = o.geometry; });
    const reach = (key) => { // where the leaves of a valve begin and end along the flow
      const [at, way] = VALVES[key], p = meshes[key].attributes.position, q = v(0, 0); let lo = 9, hi = -9;
      for (let i = 0; i < p.count; i++) { const t = q.fromBufferAttribute(p, i).sub(at).dot(way); lo = Math.min(lo, t); hi = Math.max(hi, t); }
      return { key, at, way, much: VALVES[key][2], from: lo + (hi - lo) * 0.15, to: hi, shut: shut[key] };
    };
    for (const [key, g] of Object.entries(meshes)) {
      const valve = VALVES[key] ? reach(key) : key === "strings" ? reach("mitral") : null, vessel = /aorta|lung|body|coronary|Veins/.test(key);
      const m = new THREE.Mesh(g, alive(pbr({ vertexColors: true, side: THREE.DoubleSide, roughness: key === "opened" ? 0.6 : valve ? 0.45 : vessel ? 0.38 : 0.44, clearcoat: key === "opened" ? 0.12 : valve ? 0.3 : 0.5, clearcoatRoughness: 0.35 }), valve, key === "opened" && { value: heart.matrixWorld }));
      m.frustumCulled = false; parts[key] = m; heart.add(m);
    }
    for (const key of ["coronary", "cardiacVeins", "bodyVeins", "lungVeins"]) parts[key].material.clippingPlanes = [cut];
    apply();
  }, undefined, () => host.dispatchEvent(new Event("lost")));

  // ---- the artery, enlarged and cut lengthways
  const art = new THREE.Group(); art.rotation.z = Math.PI / 2 - 0.12; world.add(art);
  const wallMat = pbr({ color: "#b4474a", side: THREE.DoubleSide }), fatMat = pbr({ color: "#e6c36a", roughness: 0.6, side: THREE.DoubleSide });
  const edge = LONG / 2;
  art.add(halfTube([[ROOM, -edge], [WALL, -edge], [WALL, edge], [ROOM, edge], [ROOM, -edge]], wallMat));
  for (const z of [-1, 1]) { const face = new THREE.Mesh(new THREE.PlaneGeometry(WALL - ROOM, LONG), pbr({ color: "#dc8f85", side: THREE.DoubleSide })); face.position.set((z * (WALL + ROOM)) / 2, 0, 0.001); art.add(face); }
  const plaque = new THREE.Mesh(new THREE.BufferGeometry(), fatMat), plaqueFace = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), fatMat); art.add(m); return m; }); art.add(plaque);
  const clot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), pbr({ color: "#4a0a10", roughness: 0.5 })); clot.position.set(0, 0.15, 0); art.add(clot);
  const stent = new THREE.Group(), steel = pbr({ color: "#d5dde5", metalness: 1, roughness: 0.25 }); art.add(stent);
  for (let i = 0; i < 9; i++) { // rings of zigzag wire
    const wire = Array.from({ length: 97 }, (_, j) => { const a = (j / 96) * Math.PI * 2; return v(Math.cos(a), (i - 4) * 0.2 + 0.09 * Math.asin(Math.sin(a * 8)) / 1.57, Math.sin(a)); });
    stent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire, true), 192, 0.022, 6, true), steel));
  }
  let drawn = -1;
  const shapePlaque = (much) => {
    if (Math.abs(much - drawn) < 0.004) return; drawn = much;
    const ys = Array.from({ length: 41 }, (_, i) => -1.7 + i * 0.085), inner = (y) => ROOM - bulge(y, much) - 0.002;
    plaque.geometry.dispose(); plaque.geometry = new THREE.LatheGeometry(ys.map((y) => new THREE.Vector2(inner(y), y)), 48, Math.PI / 2, Math.PI);
    [-1, 1].forEach((s, n) => {
      const shape = new THREE.Shape(); ys.forEach((y, i) => shape[i ? "lineTo" : "moveTo"](s * inner(y), y)); shape.lineTo(s * ROOM, 1.7); shape.lineTo(s * ROOM, -1.7);
      plaqueFace[n].geometry.dispose(); plaqueFace[n].geometry = new THREE.ShapeGeometry(shape); plaqueFace[n].position.z = 0.003;
    });
  };
  const cell = new THREE.SphereGeometry(0.085, 14, 10); cell.scale(1, 0.42, 1);
  const spot = new THREE.Object3D(), many = (n, color) => { const m = new THREE.InstancedMesh(cell, pbr({ color, roughness: 0.35 }), n); m.frustumCulled = false; return m; };
  const cells = many(64, "#d1232a"); art.add(cells);
  const seat = Array.from({ length: 64 }, (_, i) => ({ y: ((i * 0.618) % 1), r: Math.sqrt((i * 0.377) % 1), a: Math.PI + ((i * 0.733) % 1) * Math.PI, turn: i }));
  let travelled = 0;

  // ---- blood through the open heart: fill the upper chamber, drop to the lower one, be pushed out
  const road = (...p) => new THREE.CatmullRomCurve3(p);
  const SIDES = [
    { gone: [0.06, 0.26], mesh: many(54, "#5b4a9e"), // its way out lies in front of the cut, so it fades before it crosses the left side
      legs: [road(v(-2.1, -3.6, -1.6), v(-2.1, -1.5, -1.6), v(-2.3, -0.4, -0.1)), road(v(-2.3, -0.4, -0.1), v(-1.6, -1.1, 0.5), TRICUSPID, v(0.2, -1.75, 1.45), v(1.1, -1.95, 1.8)), road(v(1.1, -1.95, 1.8), v(0.5, -1.2, 1.9), PULMONARY, v(-0.6, 2.5, 0.6))] },
    { gone: [0.35, 0.68], mesh: many(54, "#dd2a2a"), legs: [road(v(-0.45, 1.75, -1.75), v(-0.6, 1.4, -1.5), v(-0.9, 0.7, -1.0)), road(v(-0.9, 0.7, -1.0), v(-0.5, -0.1, -0.7), MITRAL, v(1.0, -0.95, 0), v(2.1, -1.3, 0.55)), road(v(2.1, -1.3, 0.55), v(1.0, -0.6, 0.35), AORTIC, v(-1.5, 2.3, 0.7))] },
  ];
  SIDES.forEach((s) => heart.add(s.mesh));

  // ---- the tracing
  const strip = document.createElement("canvas"); strip.width = 560; strip.height = 120; strip.className = "ex-trace"; strip.setAttribute("aria-hidden", "true"); host.appendChild(strip);
  const pen = strip.getContext("2d"), past = new Array(280).fill(0);
  let phase = 0.6, last = 0, gap = 1, drip = 0;
  const hump = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
  const volts = (x, afib, t) => (afib ? 0.045 * Math.sin(t * 41) + 0.03 * Math.sin(t * 57) : 0.13 * hump(x, 0.05, 0.022)) - 0.1 * hump(x, 0.145, 0.008) + 1 * hump(x, 0.165, 0.013) - 0.22 * hump(x, 0.187, 0.009) + 0.24 * hump(x, 0.4, 0.045);

  function apply() {
    const open = k.open > 0.5;
    Object.entries(parts).forEach(([key, m]) => {
      m.visible = ["opened", "papillary", "strings", "mitral", "tricuspid"].includes(key) ? open : ["outside", "aorta", "lungArtery"].includes(key) ? !open : ["aortic", "pulmonary"].includes(key) ? false : true;
    });
    heart.quaternion.slerpQuaternions(POSE.shut, POSE.open, k.open);
    const tall = camera.aspect < 1.25; // on a phone the enlarged artery goes above the heart, not beside it
    heart.position.set((tall ? 0 : -1.3 * k.art) - 0.15, -0.8 * (1 - k.open) + 0.5 * k.open - (tall ? 1.1 * k.art : 0), 0);
    if (tall) art.position.set(0.7, 4.7, 1.2); else art.position.set(3.7, 2.55, 1.2); heart.scale.setScalar((1 + 0.13 * k.open) * (0.95 - 0.05 * k.art));
    art.visible = k.art > 0.02; art.scale.setScalar(Math.max(0.001, 1.25 * k.art));
    shapePlaque(k.plaque);
    clot.visible = k.clot > 0.02; clot.scale.set(0.95 * k.clot + 0.001, 1.9 * k.clot + 0.001, 0.8 * k.clot + 0.001);
    stent.visible = k.stent > 0.02; const r = 0.15 + (ROOM - bulge(0, k.plaque) - 0.17) * k.stent; stent.scale.set(r, 1, r);
    moving.uWide.value = k.wide; moving.uSick.value = k.sick; moving.uDead.value = k.dead;
    SIDES.forEach((s) => { s.mesh.visible = open; });
  }

  const inHeart = (p) => p.clone().applyMatrix4(heart.matrixWorld), tag = (text, side, p, hot) => ({ text, side, at: p, hot });
  const tags = labels(host, camera, () => {
    if (!parts.outside) return [];
    if (k.open > 0.9) return [tag("Right atrium", -1, inHeart(RA)), tag("Right ventricle", -1, inHeart(v(0.9, -2.2, 1.9))), tag("Tricuspid valve", -1, inHeart(TRICUSPID)), tag("Left atrium", 1, inHeart(LA)), tag("Mitral valve", 1, inHeart(MITRAL)),
      tag(name === "weak" ? "Left ventricle, stretched" : "Left ventricle", 1, inHeart(LV), name === "weak"), ...(name === "rhythm" ? [] : [tag("Muscle wall", 1, inHeart(v(3.3, -1.6, 1.0)))])];
    if (k.open > 0.1) return [];
    const list = [tag("From the body", -1, inHeart(v(-2.9, 3.4, 0.1))), tag("Right ventricle", -1, inHeart(v(0, -1.6, 2.35)))];
    if (k.art < 0.5) return [...list, tag("Aorta, to the body", 1, inHeart(v(-1.5, 4.2, -0.3))), tag("To the lungs", 1, inHeart(v(-0.3, 2.3, 0.6))), tag("Heart's own artery", 1, inHeart(v(1.55, 0.5, 1.5))), tag("Left ventricle", 1, inHeart(v(3.0, -0.5, 0.9)))];
    const mid = art.localToWorld(camera.aspect < 1.25 ? v(-0.95, -0.6, 0.1) : v(0.3, 0.2, 0.1));
    return [...list, tag(name === "stent" ? "Stent holds it open" : name === "attack" ? "Clot blocks the artery" : "Fatty build-up", 1, mid, true), ...(name === "attack" ? [tag("Muscle without blood", 1, inHeart(v(2.5, -1.3, 2.0)), true)] : name === "narrowed" ? [tag("Muscle short of blood", 1, inHeart(v(2.5, -1.3, 2.0)), true)] : [])];
  });
  // a line from the front artery to its enlarged view
  const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([v(0, 0), v(1, 1)]), new THREE.LineBasicMaterial({ color: "#e6f8fc", transparent: true, opacity: 0.7 })); world.add(link);

  return {
    set(next) {
      name = next; tween?.kill();
      tween = gsap.to(k, { ...BASE, ...STATE[next], duration: calm ? 0 : 1.5, ease: "power2.inOut", onUpdate: apply, onComplete: apply });
      gsap.to(camera.position, { x: 0, y: 0.4, z: 17, duration: calm ? 0 : 1.2, ease: "power2.inOut", overwrite: true });
    },
    frame(t) {
      const dt = Math.min(0.05, t - last), afib = name === "rhythm"; last = t;
      if (!calm) phase += dt / gap;
      if (phase >= 1) { phase -= 1; gap = afib ? 0.45 + Math.random() * 0.65 : name === "weak" ? 0.72 : 0.95; } // in this rhythm no two gaps are alike
      const squeeze = smooth(phase, 0.16, 0.34) * (1 - smooth(phase, 0.44, 0.6));
      moving.uV.value = squeeze * k.squeeze;
      moving.uA.value = afib ? 0.22 + 0.22 * Math.sin(t * 37) * Math.sin(t * 23) : smooth(phase, 0, 0.07) * (1 - smooth(phase, 0.12, 0.22));
      const inlet = smooth(phase, 0.13, 0.2) * (1 - smooth(phase, 0.5, 0.6)); shut.mitral.value = shut.tricuspid.value = inlet;
      heart.updateMatrixWorld();
      // the cut plane is only in force when the heart is open
      cut.setFromNormalAndCoplanarPoint(FACING.clone().negate(), APEX.clone().addScaledVector(FACING, k.open > 0.5 ? -0.08 : 99)).applyMatrix4(heart.matrixWorld);
      if (k.open > 0.5) SIDES.forEach((side) => {
        const go = [phase, (phase > 0.55 ? (phase - 0.55) * 0.75 : 0) + (phase < 0.13 ? 0.34 + phase * 5 : phase > 0.13 && phase < 0.55 ? 1 : 0), smooth(phase, 0.2, 0.5)];
        for (let i = 0; i < 54; i++) {
          const leg = i % 3, f = clamp(leg === 1 ? (phase < 0.55 && phase >= 0.13 ? 1 : go[1]) : go[leg], 0, 1), lag = ((i * 0.37) % 1) * 0.28, u = clamp(f * 1.28 - lag, 0, 1);
          const full = leg === 2 && name === "weak" ? u * 0.55 : u, p = side.legs[leg].getPoint(full), fan = 0.1 + 0.3 * Math.sin(Math.PI * (leg === 1 ? full : 0.4)) ** 2;
          const a = i * 2.4, swirl = calm ? 0 : Math.sin(t * 2 + i) * 0.05;
          spot.position.set(p.x + Math.cos(a) * fan + swirl, p.y + Math.sin(a) * fan * 0.8, p.z + Math.sin(a * 1.7) * fan * 0.7);
          spot.rotation.set(a, t * 1.5 + i, 0); spot.scale.setScalar(Math.max(0.001, 1.05 * (leg === 2 ? 1 - smooth(full, side.gone[0], side.gone[1]) : 1) * (leg === 0 ? smooth(u, 0, 0.4) : 1))); spot.updateMatrix(); side.mesh.setMatrixAt(i, spot.matrix);
        }
        side.mesh.instanceMatrix.needsUpdate = true;
      });
      if (art.visible) {
        const lumen = (y) => ROOM - bulge(y, k.plaque) - 0.09;
        if (!calm) travelled += dt * (1 - k.clot) * (0.2 + 0.55 * squeeze) * (1 - 0.45 * k.plaque * (1 - k.stent));
        seat.forEach((s, i) => {
          let y = ((s.y + travelled) % 1) * LONG - edge;
          if (k.clot > 0.3) y = edge - 0.1 - s.y * (edge - 0.85) * 1.0; // nothing passes the clot
          const r = s.r * Math.max(0.03, lumen(-y));
          spot.position.set(Math.cos(s.a) * r, k.clot > 0.3 ? y : -y, Math.sin(s.a) * r * 0.9); spot.rotation.set(s.turn, s.turn * 2 + (calm || k.clot > 0.3 ? 0 : t), 0); spot.scale.setScalar(0.95); spot.updateMatrix(); cells.setMatrixAt(i, spot.matrix);
        });
        cells.instanceMatrix.needsUpdate = true;
        const from = inHeart(v(1.55, 0.35, 1.55)), to = art.localToWorld(v(-WALL, 0.9, 0)), p = link.geometry.attributes.position; p.setXYZ(0, from.x, from.y, from.z); p.setXYZ(1, to.x, to.y, to.z); p.needsUpdate = true;
      }
      link.visible = k.art > 0.9;
      // the tracing runs along the bottom; it is left out where it would need a doctor to read it
      const traced = ["normal", "inside", "rhythm"].includes(name); strip.hidden = !traced;
      if (traced) {
        drip += dt; if (calm) { past.forEach((_, i) => { past[i] = volts((i / 90) % 1, afib, i / 60); }); } else while (drip > 1 / 60) { past.push(volts(Math.max(0, phase - drip / gap), afib, t - drip)); past.shift(); drip -= 1 / 60; }
        pen.clearRect(0, 0, 560, 120); pen.beginPath(); past.forEach((y, i) => pen.lineTo(i * 2, 92 - y * 74)); pen.strokeStyle = "#8ff0c0"; pen.lineWidth = 3; pen.lineJoin = "round"; pen.stroke();
      }
      tags.update();
    },
    stop() { gone = true; tween?.kill(); gsap.killTweensOf(camera.position); tags.remove(); strip.remove(); },
  };
}

export default function Heart3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 17 });
  useEffect(() => { const el = host.current, gone = () => setLost(true); el?.addEventListener("lost", gone); return () => el?.removeEventListener("lost", gone); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a heart: ${HEART[name][0]}`} />
      <div className="ex-chips">{Object.entries(HEART).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{HEART[name][0]}</strong><p>{HEART[name][1]}</p></div>
      <p className="ex-note">A model to explain, not this patient's heart or heart tracing. Drag to turn it. Anatomy: HuBMAP Human Reference Atlas (CC BY 4.0), adapted.</p>
    </div>
  );
}
