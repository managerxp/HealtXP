// A left knee to explain with: bending, its inside, and what common problems and a replacement change.
// Shapes: HuBMAP (blender/make_knee.py). The ligaments run between the atlas's own attachment places and are drawn here, fibre by fibre.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/knee.glb?url";
import { pbr, still, useStage } from "./stage3d";
import { KNEE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
// places inside the model, printed by make_knee.py. x is the outer side of the knee, z the front.
const AT = {
  aclTop: v(0.334, 0.526, -0.738), pclTop: v(-0.163, 0.491, -0.367), mclTop: v(-2.005, 1.117, -0.357), lclTop: v(1.839, 1.091, -0.314),
  aclLow: v(0.152, -0.612, 0.702), pclLow: v(0.242, -0.935, -1.166), mclMid: v(-1.56, -1.16, 0.027), mclLow: v(-0.62, -2.87, 0.117), lclLow: v(2.031, -1.22, -1.307),
  tuber: v(0.647, -2.51, 1.521), capLow: v(0.725, 0.381, 2.59), capTop: v(0.729, 2.195, 2.628), cap: v(0.684, 1.304, 2.706), inner: v(-0.78, -0.53, 0.07), outer: v(1.173, -0.432, -0.017), load: v(-0.773, -0.464, -0.214),
};
const LEVEL = -0.823; // where the shin bone is cut for the replacement
const AXIS = AT.lclTop.clone().sub(AT.mclTop).normalize(), HUB = AT.lclTop.clone().add(AT.mclTop).multiplyScalar(0.5); // the line the knee bends about
const about = (p, angle) => p.clone().sub(HUB).applyAxisAngle(AXIS, angle).add(HUB);

// bend and swing in radians; cap = kneecap shown, thigh = thigh bone shown; the rest say how much of each change there is
const BASE = { bend: 0.1, swing: 0, cap: 1, thigh: 1, worn: 0, torn: 0, acl: 0, implant: 0, x: 0, y: -0.35, size: 1, pitch: 0.06, yaw: -0.62 };
const OPEN = { cap: 0, bend: 1.35, pitch: -1.2, yaw: -0.12, y: 0.55, size: 1.22 };
const STATE = {
  normal: { swing: 1.1, y: 0 }, inside: OPEN, worn: { worn: 1, cap: 0, bend: 0.95, pitch: -0.8, yaw: 0.22, size: 1.22, y: 0.3 }, meniscus: { torn: 1, thigh: 0, cap: 0, bend: 0, pitch: 0.95, yaw: 0.12, size: 2, y: 1.2 },
  acl: { ...OPEN, acl: 1 }, implant: { implant: 1, cap: 0, swing: 0.75, pitch: 0.02, yaw: -0.45, size: 1.05, y: -0.2 },
};

// a whole ligament or tendon: one smooth band, fine fibres along it, going flat into the bone at both ends. free = its far end is cut, not joined
function band(thick, tint, free) {
  const RINGS = 29, ROUND = 28, n = RINGS * (ROUND + 1), geometry = new THREE.BufferGeometry(), position = new Float32Array(n * 3), uv = new Float32Array(n * 2), index = [];
  for (let j = 0; j < RINGS; j++) for (let k = 0; k <= ROUND; k++) {
    const a = j * (ROUND + 1) + k; uv[a * 2] = Math.cos((k / ROUND) * Math.PI * 2); uv[a * 2 + 1] = j / (RINGS - 1);
    if (j < RINGS - 1 && k < ROUND) index.push(a, a + 1, a + ROUND + 1, a + 1, a + ROUND + 2, a + ROUND + 1);
  }
  geometry.setIndex(index); geometry.setAttribute("position", new THREE.BufferAttribute(position, 3)); geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const material = pbr({ color: tint, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  material.defines = { ...material.defines, USE_UV: "" };
  material.onBeforeCompile = (s) => {
    s.uniforms.uWide = mesh.wide; s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      uniform float uWide;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
      float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float strands(vec2 p){ float x = p.x * uWide + 0.5 * sin(p.y * 5.0) * 0.12; float w = fwidth(x); // finer than the screen can show = left out, so it never shimmers
        return 0.5 + 0.9 * (n2(vec2(x * 9.0 + 3.0, p.y * 2.5)) - 0.5) * (1.0 - smoothstep(0.03, 0.09, w)) + 0.55 * (n2(vec2(x * 26.0, p.y * 4.0)) - 0.5) * (1.0 - smoothstep(0.012, 0.03, w)) + 0.45 * (n2(vec2(x * 61.0 + 9.0, p.y * 7.0)) - 0.5) * (1.0 - smoothstep(0.005, 0.012, w)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      float fibre = strands(vUv), ends = 1.0 - smoothstep(0.0, 0.13, ${free ? "vUv.y" : "min(vUv.y, 1.0 - vUv.y)"});
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.74 + 0.36 * fibre), vec3(0.66, 0.52, 0.35), ends * 0.75);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { float h = fibre * 0.022 * (1.0 - ends); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
  material.customProgramCacheKey = () => (free ? "tendonCut" : "tendon");
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.wide = { value: 1 };
  const p = v(0, 0), along = v(0, 0), side = v(0, 0), deep = v(0, 0);
  mesh.lay = (points, from, to) => {
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal"); mesh.wide.value = (from.length() + to.length()) / 2;
    for (let j = 0; j < RINGS; j++) {
      const t = j / (RINGS - 1), end = 1 - THREE.MathUtils.smoothstep(free ? t : Math.min(t, 1 - t), 0, 0.16); // 1 at the bone
      curve.getPoint(t, p); curve.getTangent(t, along); side.lerpVectors(from, to, t); const wide = side.length() * (1 - 0.3 * end * end); side.addScaledVector(along, -side.dot(along)).normalize(); deep.crossVectors(along, side);
      for (let k = 0; k <= ROUND; k++) { const a = (k / ROUND) * Math.PI * 2, c = Math.cos(a) * wide, d = Math.sin(a) * thick * (1 - 0.72 * end), at = (j * (ROUND + 1) + k) * 3; position[at] = p.x + side.x * c + deep.x * d; position[at + 1] = p.y + side.y * c + deep.y * d; position[at + 2] = p.z + side.z * c + deep.z * d; }
    }
    geometry.attributes.position.needsUpdate = true; geometry.computeVertexNormals();
  };
  return mesh;
}

// a torn one comes apart into fibres. lay(points, width at each end, tear) puts it in place.
function bundle(count, thick, radius, tint) {
  const RINGS = 17, ROUND = 6, n = count * RINGS * ROUND, geometry = new THREE.BufferGeometry(), position = new Float32Array(n * 3), normal = new Float32Array(n * 3), colour = new Float32Array(n * 3), index = [];
  const fibres = Array.from({ length: count }, (_, i) => { const r = Math.sqrt((i + 0.5) / count), a = i * 2.39996; return { u: r * Math.cos(a), w: r * Math.sin(a), cut: 0.5 + 0.13 * Math.sin(i * 7.3), lean: Math.sin(i * 3.7), fall: Math.cos(i * 5.1) }; });
  const shade = new THREE.Color();
  fibres.forEach((f, i) => { shade.set(tint).multiplyScalar(0.82 + 0.2 * Math.abs(Math.sin(i * 12.9))); for (let j = 0; j < RINGS * ROUND; j++) shade.toArray(colour, (i * RINGS * ROUND + j) * 3); });
  for (let i = 0; i < count; i++) for (let j = 0; j < RINGS - 1; j++) for (let k = 0; k < ROUND; k++) {
    const a = (i * RINGS + j) * ROUND + k, b = (i * RINGS + j) * ROUND + ((k + 1) % ROUND); index.push(a, b, a + ROUND, b, b + ROUND, a + ROUND);
  }
  geometry.setIndex(index); for (const [key, a] of [["position", position], ["normal", normal], ["color", colour]]) geometry.setAttribute(key, new THREE.BufferAttribute(a, 3));
  const mesh = new THREE.Mesh(geometry, pbr({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, side: THREE.DoubleSide })); mesh.frustumCulled = false;
  const p = v(0, 0), along = v(0, 0), side = v(0, 0), deep = v(0, 0), out = v(0, 0);
  mesh.lay = (points, from, to, tear = 0) => {
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal"), half = (RINGS - 1) / 2;
    fibres.forEach((f, i) => {
      for (let j = 0; j < RINGS; j++) {
        const first = j < half, near = first ? j / (half - 1) : 1 - (j - half) / half, gap = 0.04 + 0.1 * tear; // near = 1 at the torn end
        const t = tear > 0.02 ? (first ? near * (f.cut - gap) : 1 - near * (1 - f.cut - gap)) : j / (RINGS - 1);
        curve.getPoint(t, p); curve.getTangent(t, along); side.lerpVectors(from, to, t); const wide = side.length(); side.addScaledVector(along, -side.dot(along)).normalize(); deep.crossVectors(along, side);
        const loose = tear * near * near, size = radius * (tear > 0.02 ? Math.max(0, 1 - near ** 6) : 1);
        p.addScaledVector(side, f.u * wide * (1 + 0.5 * loose) + f.lean * 0.16 * loose).addScaledVector(deep, f.w * thick * (1 + 0.7 * loose) + f.fall * 0.16 * loose); p.y -= 0.16 * loose * (1 + f.fall * 0.5);
        for (let k = 0; k < ROUND; k++) { const a = (k / ROUND) * Math.PI * 2; out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(deep, Math.sin(a)); const at = ((i * RINGS + j) * ROUND + k) * 3; out.toArray(normal, at); position[at] = p.x + out.x * size; position[at + 1] = p.y + out.y * size; position[at + 2] = p.z + out.z * size; }
      }
    });
    geometry.attributes.position.needsUpdate = true; geometry.attributes.normal.needsUpdate = true;
  };
  return mesh;
}

function build(world, camera, controls, host) {
  const calm = still(), knee = new THREE.Group(), thigh = new THREE.Group(), shin = new THREE.Group(), cap = new THREE.Group(), k = { ...BASE }, parts = {};
  knee.rotation.order = "YXZ"; knee.add(thigh, shin, cap); world.add(knee); world.environmentIntensity = 0.42;
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(-6, 3, -3); world.add(rim);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.3; controls.maxPolarAngle = 2.8;
  const saw = new THREE.Plane(); let name = "normal", gone = false, tween, settled = true, clock = 0, last = 0, turned = 0, slid = 0;

  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const found = []; file.scene.traverse((o) => { if (o.isMesh) found.push(o); });
    for (const { name: key, geometry } of found) {
      const steel = key === "femurMetal" || key === "tray", soft = /Cartilage|Worn|meniscus/.test(key), m = new THREE.Mesh(geometry, steel ? pbr({ color: "#cfd6dc", metalness: 1, roughness: 0.2, clearcoat: 0.3 })
        : pbr({ vertexColors: true, side: THREE.DoubleSide, roughness: soft ? 0.3 : 0.55, clearcoat: soft ? 0.8 : 0.15, clearcoatRoughness: soft ? 0.2 : 0.5 }));
      if (key === "tibia") m.material.clippingPlanes = [saw];
      parts[key] = m; (key.startsWith("femur") ? thigh : key.startsWith("patella") ? cap : shin).add(m);
    }
    apply();
  }, undefined, () => host.dispatchEvent(new Event("lost")));

  const IVORY = "#e4d3b4", cord = { acl: band(0.2, IVORY), torn: bundle(46, 0.17, 0.034, IVORY), pcl: band(0.23, IVORY), mcl: band(0.075, IVORY), lcl: band(0.11, IVORY), tendon: band(0.13, IVORY), pull: band(0.19, IVORY, true) };
  Object.values(cord).forEach((m) => knee.add(m));
  const X = v(1, 0), Z = v(0, 0, 1), LONG = AT.capLow.distanceTo(AT.tuber);
  const low = (p) => shin.localToWorld2(p);
  shin.localToWorld2 = (p) => p.clone().applyMatrix4(shin.matrix); // into the knee's own space

  function pose() { // where everything is at this bend
    shin.matrixAutoUpdate = false;
    shin.matrix.makeTranslation(HUB.x, HUB.y, HUB.z).multiply(new THREE.Matrix4().makeRotationAxis(AXIS, turned)).multiply(new THREE.Matrix4().makeTranslation(-HUB.x, -HUB.y, -HUB.z))
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.06 * k.worn, slid)).multiply(new THREE.Matrix4().makeRotationZ(-0.055 * k.worn));
    shin.matrixWorldNeedsUpdate = true;
    // the kneecap slides down its groove just far enough to keep its tendon the same length
    const tuber = low(AT.tuber); let a = 0, b = Math.max(0.01, turned);
    for (let i = 0; i < 14; i++) { const mid = (a + b) / 2; if (slide(AT.capLow, mid).distanceTo(tuber) > LONG) a = mid; else b = mid; }
    const at = (a + b) / 2, home = slide(HUB, at);
    cap.quaternion.setFromAxisAngle(AXIS, at); cap.position.copy(home).sub(HUB.clone().applyQuaternion(cap.quaternion));
    const top = slide(AT.capTop, at), pole = slide(AT.capLow, at);
    cord.tendon.lay([low(AT.tuber.clone().add(v(0, -0.3, -0.22))), tuber, tuber.clone().lerp(pole, 0.5).add(v(0, 0, 0.05)), pole.clone().add(v(0, 0.3, 0.1)), slide(AT.cap.clone().add(v(0, -0.1, 0.1)), at)], X.clone().multiplyScalar(0.42), X.clone().multiplyScalar(0.5));
    cord.pull.lay([slide(AT.cap.clone().add(v(0, 0.35, 0.1)), at), top.clone().add(v(0, -0.1, 0.12)), top.clone().lerp(v(0.35, 2.9, 2.15), 0.5).add(v(0, 0.12 * at, 0.16 * at)), v(0.35, 2.95, 2.12), v(0.32, 3.42, 2.0)], X.clone().multiplyScalar(0.62), X.clone().multiplyScalar(0.7));
    cord.acl.lay([low(AT.aclLow), AT.aclTop], X.clone().multiplyScalar(0.26), Z.clone().multiplyScalar(0.34));
    if (k.acl > 0.01) cord.torn.lay([low(AT.aclLow), AT.aclTop], X.clone().multiplyScalar(0.26), Z.clone().multiplyScalar(0.34), k.acl);
    cord.pcl.lay([low(AT.pclLow), AT.pclTop], X.clone().multiplyScalar(0.28), Z.clone().multiplyScalar(0.4));
    const mid = low(AT.mclMid); mid.x -= 0.06;
    cord.mcl.lay([AT.mclTop.clone().add(v(-0.03, 0)), AT.mclTop.clone().lerp(mid, 0.55).add(v(-0.1, 0)), mid, low(AT.mclLow).add(v(-0.06, 0))], Z.clone().multiplyScalar(0.3), Z.clone().multiplyScalar(0.34));
    cord.lcl.lay([AT.lclTop.clone().add(v(0.04, 0)), AT.lclTop.clone().lerp(low(AT.lclLow), 0.5).add(v(0.1, 0)), low(AT.lclLow).add(v(0.03, 0.1))], Z.clone().multiplyScalar(0.15), Z.clone().multiplyScalar(0.13));
  }
  const slide = (p, a) => { const d = about(AT.cap, a).sub(HUB).normalize(); return about(p, a).addScaledVector(d, -0.42 * THREE.MathUtils.smoothstep(a, 0, 1)); };

  function apply() {
    const on = (key, yes) => { if (parts[key]) parts[key].visible = yes; }, worn = k.worn > 0.5, torn = k.torn > 0.5, made = k.implant > 0.5, bare = k.thigh < 0.5;
    thigh.visible = !bare; cap.visible = k.cap > 0.5;
    for (const [key, yes] of Object.entries({ femurCartilage: !worn && !made, femurWorn: worn, femurSpurs: worn, femurBald: worn, tibiaBald: worn, femurMetal: made, tibiaCartilage: !worn && !made, tibiaWorn: worn, tibiaSpurs: worn, meniscusOuter: !made, meniscusInner: !torn && !made, meniscusTorn: torn, tray: made, plastic: made })) on(key, yes);
    cord.tendon.visible = cord.pull.visible = k.cap > 0.5; cord.pcl.visible = !bare && !made; cord.acl.visible = cord.pcl.visible && k.acl <= 0.01; cord.torn.visible = k.acl > 0.01; cord.mcl.visible = cord.lcl.visible = !bare;
    const narrow = camera.aspect < 1.25 ? 0.97 : 1;
    knee.position.set(k.x, k.y, 0); knee.rotation.set(k.pitch, k.yaw, 0); knee.scale.setScalar(k.size * narrow);
  }

  const inKnee = (p) => knee.localToWorld(p.clone()), tag = (text, side, p, hot) => ({ text, side, at: inKnee(p), hot }), onShin = (p) => low(p), onCap = (p) => p.clone().applyMatrix4(cap.matrix);
  const SHOW = {
    normal: () => [tag("Kneecap", -1, onCap(v(0.1, 1.5, 3.0))), tag("Tendon", -1, onShin(v(0.5, -1.2, 2.05))), tag("Shin bone", -1, onShin(v(0.75, -3.1, 0.55))), tag("Thigh bone", 1, v(1.0, 2.7, 0.5)), tag("Cartilage", 1, v(1.5, -0.2, 0.95)), tag("Calf bone", 1, onShin(v(2.1, -2.6, -1.0)))],
    inside: () => [tag("Front cross ligament (ACL)", 1, onShin(AT.aclLow).lerp(AT.aclTop, 0.45)), tag("Back cross ligament (PCL)", -1, onShin(AT.pclLow).lerp(AT.pclTop, 0.85)), tag("Inner side ligament", -1, onShin(v(-1.55, -1.3, 0.1))), tag("Outer side ligament", 1, onShin(AT.lclLow).lerp(AT.lclTop, 0.5)), tag("Inner meniscus", -1, onShin(v(-1.35, -0.5, 0.75))), tag("Outer meniscus", 1, onShin(v(1.6, -0.45, 0.75)))],
    worn: () => [tag("Cartilage worn away", -1, v(-0.85, -0.5, 0.15), true), tag("Extra bone", -1, onShin(v(-0.72, -0.78, 1.08)), true), tag("Gap still healthy", 1, onShin(v(1.45, -0.35, 1.0)))],
    meniscus: () => [tag("Tear", -1, onShin(v(-1.38, -0.42, 0.0)), true), tag("Not torn", 1, onShin(v(1.7, -0.35, 0.1))), tag("Front", 1, onShin(v(0.5, -0.9, 1.75)))],
    acl: () => [tag("Torn ACL", 1, onShin(AT.aclLow).lerp(AT.aclTop, 0.4), true), tag("Shin slides forward", -1, onShin(v(-0.1, -1.9, 1.3)), true), tag("PCL, not torn", -1, onShin(AT.pclLow).lerp(AT.pclTop, 0.85))],
    implant: () => [tag("Metal cap", -1, v(-0.6, 0.25, 1.35), true), tag("Hard plastic", 1, onShin(v(1.3, -0.5, 0.95)), true), tag("Metal tray", -1, onShin(v(-0.9, -0.76, 1.05)), true)],
  };
  const tags = labels(host, camera, () => (parts.femur && settled ? SHOW[name]() : []));

  return {
    set(next) {
      name = next; tween?.kill(); settled = calm; clock = 0;
      tween = gsap.to(k, { ...BASE, ...STATE[next], duration: calm ? 0 : 1.5, ease: "power2.inOut", onUpdate: () => { apply(); if (tween?.progress() > 0.72) settled = true; }, onComplete: () => { settled = true; apply(); } });
      gsap.to(camera.position, { x: 0, y: 0.4, z: 17, duration: calm ? 0 : 1.2, ease: "power2.inOut", overwrite: true });
    },
    frame(t) {
      const dt = Math.min(0.05, t - last); last = t; if (!calm) clock += dt;
      const wave = calm ? 0.35 : (1 - Math.cos(clock * 0.85)) / 2;
      turned = k.bend + k.swing * wave; slid = 0.26 * k.acl * (calm ? 1 : wave);
      pose(); knee.updateMatrixWorld();
      saw.setFromNormalAndCoplanarPoint(v(0, -1), v(0, k.implant > 0.5 ? LEVEL : 99)).applyMatrix4(shin.matrixWorld);
      tags.update();
    },
    stop() { gone = true; tween?.kill(); gsap.killTweensOf(camera.position); tags.remove(); },
  };
}

export default function Knee3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 17 });
  useEffect(() => { const el = host.current, gone = () => setLost(true); el?.addEventListener("lost", gone); return () => el?.removeEventListener("lost", gone); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a knee: ${KNEE[name][0]}`} />
      <div className="ex-chips">{Object.entries(KNEE).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{KNEE[name][0]}</strong><p>{KNEE[name][1]}</p></div>
      <p className="ex-note">A model of a left knee to explain, not this patient's knee or scan. The kneecap is left out of most views so the inside can be seen. Drag to turn it. Anatomy: HuBMAP Human Reference Atlas (CC BY 4.0), adapted; the ligaments and the changes are drawn.</p>
    </div>
  );
}
