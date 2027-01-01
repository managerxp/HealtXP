// A spine to explain with: how it bends, its inside, a slipped disc, wear, a collapsed bone and a sideways curve.
// Shapes: BodyParts3D (blender/make_spine.py). Every bone is a piece of its own, and discs and nerves follow the bones next to them.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/spine.glb?url";
import sliceUrl from "../assets/models/spine-slice.webp";
import { grained, pbr, still, useStage } from "./stage3d";
import { SPINE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, clamp } = THREE.MathUtils;
// bones from the bottom up, and the middle of the disc under each one, printed by make_spine.py. x is the patient's left, z the front.
const NAMES = ["S", "L5", "L4", "L3", "L2", "L1", "T12", "T11", "T10", "T9", "T8", "T7", "T6", "T5", "T4", "T3", "T2", "T1", "C7", "C6", "C5", "C4", "C3", "C2", "C1"];
const PIVOT = [[-2.5, -0.1], [-2.207, 0.075], [-1.879, 0.185], [-1.58, 0.287], [-1.232, 0.321], [-0.894, 0.284], [-0.598, 0.205], [-0.301, 0.12], [-0.024, 0.037], [0.248, -0.034], [0.52, -0.087], [0.771, -0.138], [1.031, -0.166], [1.298, -0.156], [1.547, -0.128], [1.771, -0.064], [1.982, 0.018], [2.183, 0.088], [2.358, 0.137], [2.52, 0.169], [2.679, 0.188], [2.84, 0.177], [3.0, 0.157], [3.162, 0.132], [3.382, 0.155]].map(([y, z]) => v(0, y, z));
const MIDDLE = PIVOT.map((p, i) => (i < 24 ? p.clone().lerp(PIVOT[i + 1], 0.5) : v(0, 3.47, 0.1)));
const SLICE = { top: -1.22, low: -3.099, front: 0.53, back: -0.569 }, L1 = { low: -0.908, tall: 0.328, back: 0.12, deep: 0.3 }, CRUSH = 0.38;
const at = (keys, i) => { for (let n = 1; n < keys.length; n++) if (i <= keys[n][0]) { const [a, x] = keys[n - 1], [b, y] = keys[n]; return x + ((y - x) * (i - a)) / (b - a); } return keys[keys.length - 1][1]; };
// how much of a movement each bone has done: bending is shared out, mostly lower back and neck; the sideways curve is an S
const SHARE = NAMES.map((_, i) => at([[0, 0], [5, 0.5], [17, 0.7], [24, 1]], i));
const SIDE = NAMES.map((_, i) => at([[0, 0], [1, -0.3], [2, -0.42], [3.5, -0.05], [6, 0.78], [7.5, 0.85], [10, 0.05], [13, -0.8], [14.5, -0.7], [17, -0.15], [20, 0], [24, 0]], i));
const TWIST = NAMES.map((_, i) => at([[0, 0], [3, 0.5], [6, 0], [10, -1], [14, 0], [24, 0]], i));
const TINT = NAMES.map((n) => new THREE.Color({ S: "#d8c6ea", L: "#ffb59c", T: "#ffe2a6", C: "#9fe0d6" }[n[0]]));

// from, to = bones shown; bend, curve, slip, wear, crush = how much of each; look = height in the middle of the picture
const BASE = { bend: 0, swing: 0, curve: 0, slip: 0, wear: 0, crush: 0, tint: 0, cut: 0, look: 0.37, deep: 0, size: 1.24, pitch: 0, yaw: -1.2 };
const STATE = {
  normal: { swing: 0.75, tint: 1, show: [0, 24] }, inside: { cut: 1, look: -2.0, size: 5, yaw: -1.32, pitch: 0.04, show: [0, 3] },
  slipped: { slip: 1, look: -1.9, deep: 0.02, size: 9.4, yaw: Math.PI - 0.2, pitch: -1.2, show: [1, 1] }, worn: { wear: 1, swing: 0.12, look: -1.93, size: 4.9, yaw: -1.05, pitch: 0.05, show: [0, 3] },
  fracture: { crush: 1, look: -0.8, size: 4.9, yaw: -1.15, pitch: 0.06, show: [3, 7] }, scoliosis: { curve: 1, yaw: Math.PI, show: [0, 24] },
};

function build(world, camera, controls, host) {
  const calm = still(), spine = new THREE.Group(), k = { ...BASE }, parts = {}, nodes = NAMES.map(() => new THREE.Bone());
  spine.rotation.order = "YXZ"; spine.add(...nodes); world.add(spine); world.environmentIntensity = 0.42;
  nodes.forEach((b) => { b.matrixAutoUpdate = false; });
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(-6, 3, -3); world.add(rim);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.3; controls.maxPolarAngle = 2.8;
  const skeleton = new THREE.Skeleton(nodes, nodes.map(() => new THREE.Matrix4())), rest = new THREE.Matrix4();
  const half = new THREE.Plane(), roof = new THREE.Plane(), floor = new THREE.Plane(), crack = { value: 0 };
  let name = "normal", gone = false, tween, settled = true, clock = 0, last = 0, shown = STATE.normal.show;

  // discs and nerves: each point goes with the two bones nearest to it. tight = how thick the soft part between them is
  function follow(geometry, material, tight) {
    const p = geometry.attributes.position, n = p.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4), q = v(0, 0), line = v(0, 0);
    for (let j = 0; j < n; j++) {
      q.fromBufferAttribute(p, j); let i = 0, t;
      if (tight !== undefined) { i = tight; line.subVectors(MIDDLE[i + 1], MIDDLE[i]).normalize(); t = smoothstep(q.sub(PIVOT[i + 1]).dot(line), -0.05, 0.05); }
      else { while (i < 23 && line.subVectors(MIDDLE[i + 1], MIDDLE[i]).dot(q.clone().sub(MIDDLE[i + 1])) > 0) i++; line.subVectors(MIDDLE[i + 1], MIDDLE[i]); t = clamp(q.sub(MIDDLE[i]).dot(line) / line.lengthSq(), 0, 1); }
      index[j * 4] = i; index[j * 4 + 1] = i + 1; weight[j * 4] = 1 - t; weight[j * 4 + 1] = t;
    }
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4)); geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
    const m = new THREE.SkinnedMesh(geometry, material); m.bind(skeleton, rest); m.frustumCulled = false; spine.add(m); return m;
  }
  function change(geometry, move) { // a second shape the piece can turn into
    const p = geometry.attributes.position, to = geometry.clone(), a = new Float32Array(p.count * 3), q = v(0, 0);
    for (let j = 0; j < p.count; j++) { q.fromBufferAttribute(p, j); move(q); q.toArray(a, j * 3); }
    to.setAttribute("position", new THREE.BufferAttribute(a, 3)); to.deleteAttribute("normal"); to.computeVertexNormals();
    geometry.morphAttributes.position = [to.attributes.position]; geometry.morphAttributes.normal = [to.attributes.normal];
  }
  const sink = (q, whole) => { const u = clamp((q.z - L1.back) / L1.deep, 0, 1.1), t = clamp((q.y - L1.low) / L1.tall, 0, 1); q.y -= CRUSH * L1.tall * u * (whole ? 1 : t); if (!whole) q.z += 0.035 * Math.sin(t * Math.PI) * smoothstep(u, 0.5, 1); };

  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const found = {}; file.scene.traverse((o) => { if (o.isMesh) found[o.name] = o.geometry; });
    const bone = (near) => { const m = pbr({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.5, clippingPlanes: [half] }); return near ? grained(m, 130, 0.0035) : m; };
    const soft = (o = {}) => pbr({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.34, clearcoat: 0.6, clippingPlanes: [half, roof], ...o }), nerve = () => soft({ roughness: 0.4, clippingPlanes: [half, roof, floor] });
    NAMES.forEach((n, i) => {
      const m = new THREE.Mesh(found[n], bone(i < 8)); if (n === "L1") { change(found[n], (q) => sink(q)); m.morphTargetInfluences = [0]; cracked(m.material); }
      parts[n] = m; nodes[i].add(m);
      if (found[`d${n}`]) {
        if (n === "L1") change(found.dL1, (q) => sink(q, true));
        if (n === "S" || n === "L5") change(found[`d${n}`], (q) => { const c = PIVOT[i + 1]; q.x += (q.x - c.x) * 0.12; q.z += (q.z - c.z) * 0.12; });
        const d = n === "L1" ? new THREE.Mesh(found.dL1, soft()) : follow(found[`d${n}`], soft(), i);
        if (n === "L1") nodes[i].add(d); // it rests on the bone that gives way
        if (d.geometry.morphAttributes.position) d.morphTargetInfluences = [0];
        parts[`d${n}`] = d;
      }
    });
    for (const n of ["sac", "strands", "nerves", "nerveL4l", "nerveL4r", "nerveL5l", "nerveL5r"]) parts[n] = follow(found[n], nerve());
    for (const [n, i] of [["spurL4", 2], ["spurL5", 1], ["spurL5low", 1], ["spurS", 0]]) { parts[n] = new THREE.Mesh(found[n], bone(true)); nodes[i].add(parts[n]); }
    const open = found.discWhole, slid = found.discSlipped.attributes;
    open.morphAttributes.position = [slid.position]; open.morphAttributes.normal = [slid.normal]; open.morphAttributes.color = [slid.color];
    parts.open = new THREE.Mesh(open, ringed(soft({ roughness: 0.28, clippingPlanes: [] }))); parts.open.morphTargetInfluences = [0]; nodes[1].add(parts.open);
    const sheet = new THREE.PlaneGeometry(SLICE.front - SLICE.back, SLICE.top - SLICE.low), map = new THREE.TextureLoader().load(sliceUrl); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    parts.slice = new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ map, roughness: 0.55, alphaTest: 0.5 })); parts.slice.rotation.y = Math.PI / 2; parts.slice.position.set(0.002, (SLICE.top + SLICE.low) / 2, (SLICE.front + SLICE.back) / 2); spine.add(parts.slice);
    apply();
  }, undefined, () => host.dispatchEvent(new Event("lost")));

  // the opened disc: red says how far from the middle, green where the soft centre is
  function ringed(m) {
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `
        float far = vColor.r, gel = smoothstep(0.3, 0.7, vColor.g), ring = 0.5 + 0.5 * sin(far * 92.0);
        vec3 tough = mix(vec3(0.72, 0.64, 0.50), vec3(0.47, 0.39, 0.28), ring * smoothstep(0.45, 0.6, far) * 0.8);
        diffuseColor.rgb = mix(tough, mix(vec3(0.22, 0.50, 0.60), vec3(0.86, 0.20, 0.10), smoothstep(0.62, 1.0, far)), gel);`);
    };
    m.customProgramCacheKey = () => "disc rings"; return m;
  }
  function cracked(m) { // broken lines across the front of the bone that gives way
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      before(s); s.uniforms.uCrack = crack;
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uCrack;").replace("#include <color_fragment>", `#include <color_fragment>
        { float h = (vSpot.y - ${L1.low.toFixed(3)}) / ${L1.tall.toFixed(3)}, j = grain3(vSpot * 22.0) * 0.20 + grain3(vSpot * 70.0) * 0.07, front = smoothstep(${(L1.back + 0.02).toFixed(3)}, ${(L1.back + 0.12).toFixed(3)}, vSpot.z);
          float line = min(abs(h - 0.48 - j + 0.12), abs(h - 0.74 + j - 0.1 + abs(vSpot.x) * 0.8)), w = 0.014 + 0.02 * grain3(vSpot * 40.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.13, 0.08), uCrack * front * 0.5 * smoothstep(0.2, 0.0, line));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.012, 0.01), uCrack * front * smoothstep(w + 0.01, w, line)); }`);
    };
    m.customProgramCacheKey = () => "cracked bone";
  }

  const turn = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, "YXZ"), one = v(1, 1, 1), place = v(0, 0), back = new THREE.Matrix4(), hinge = v(0, 0);
  function pose(bend) { // stack the bones, each on the one below
    const give = Math.atan((CRUSH * L1.tall) / L1.deep) * k.crush;
    nodes[0].matrix.identity();
    for (let i = 1; i < 25; i++) {
      hinge.copy(PIVOT[i]); if (i === 6) hinge.z += (L1.back - hinge.z) * k.crush; // tips forward over the back edge of the broken bone
      place.copy(hinge); if (i < 3) place.y -= k.wear * (i === 1 ? 0.05 : 0.045);
      place.applyMatrix4(nodes[i - 1].matrix);
      tilt.set(bend * SHARE[i] + (i > 5 ? give : 0), 0.34 * k.curve * TWIST[i], 0.74 * k.curve * SIDE[i]);
      nodes[i].matrix.compose(place, turn.setFromEuler(tilt), one).multiply(back.makeTranslation(-hinge.x, -hinge.y, -hinge.z));
    }
    nodes.forEach((b) => { b.matrixWorldNeedsUpdate = true; });
  }

  const white = new THREE.Color("#ffffff"), stale = new THREE.Color("#cbb183"), hot = new THREE.Color("#ff2a10");
  function apply() {
    if (parts.L5) {
      const [from, to] = shown, close = to < 24, slipped = k.slip > 0.02 && shown === STATE.slipped.show;
      NAMES.forEach((n, i) => {
        parts[n].visible = i >= from && i <= to; parts[n].material.color.lerpColors(white, TINT[i], k.tint * 0.8);
        if (parts[`d${n}`]) parts[`d${n}`].visible = i >= from && (i < to || (shown === STATE.inside.show && i <= to)) && !(slipped && i === 1);
      });
      for (const n of ["dS", "dL5"]) { parts[n].morphTargetInfluences[0] = k.wear; parts[n].material.color.lerpColors(white, stale, k.wear); }
      parts.L1.morphTargetInfluences[0] = parts.dL1.morphTargetInfluences[0] = crack.value = k.crush;
      for (const n of ["spurL4", "spurL5", "spurL5low", "spurS"]) parts[n].visible = k.wear > 0.5;
      parts.open.visible = slipped; parts.slice.visible = k.cut > 0.5; parts.strands.visible = close;
      const low = from < 2; for (const n of ["nerveL4l", "nerveL4r", "nerveL5l", "nerveL5r"]) parts[n].visible = !close || (low && !(from && n[6] === "4"));
    }
    const narrow = camera.aspect > 1.25 ? 1 : shown[1] < 24 ? 0.86 : 1.28, size = k.size * narrow;
    spine.rotation.set(k.pitch, k.yaw, 0); spine.scale.setScalar(size);
    spine.position.copy(place.set(0, k.look, k.deep).multiplyScalar(-size).applyEuler(spine.rotation)); spine.position.y += 0.1;
  }

  const inSpine = (p, i) => spine.localToWorld(p.clone().applyMatrix4(nodes[i].matrix)), tag = (text, side, i, p, warm) => ({ text, side, at: inSpine(p, i), hot: warm });
  const SHOW = {
    normal: () => [tag("Neck: 7 bones", 1, 21, v(0.1, 2.9, 0)), tag("Chest: 12 bones", 1, 11, v(0.15, 0.9, -0.25)), tag("Lower back: 5 bones", 1, 3, v(0.15, -1.4, 0.15)), tag("Sacrum", 1, 0, v(0.2, -2.75, -0.2)), tag("Disc", -1, 5, v(0.1, -0.598, 0.36)), tag("Spinal bone", -1, 8, v(0.1, 0.1, 0.16))],
    inside: () => [tag("Bone", -1, 2, v(0, -1.73, 0.3)), tag("Disc: tough ring", -1, 1, v(0, -1.9, 0.35)), tag("Disc: soft centre", -1, 0, v(0, -2.2, 0.08)), tag("Nerves", 1, 2, v(0, -1.55, -0.02)), tag("Back of the bone", 1, 2, v(0, -1.78, -0.3)), tag("Sacrum", 1, 0, v(0, -2.55, -0.3))],
    slipped: () => [tag("Pushed out", -1, 1, v(0.08, -1.83, 0.02), true), tag("Pressed nerve", -1, 1, v(0.105, -1.8, -0.06), true), tag("Soft centre", 1, 1, v(-0.03, -1.84, 0.19)), tag("Tough ring", 1, 1, v(-0.16, -1.87, 0.2)), tag("Other nerves", 1, 1, v(-0.02, -1.74, -0.03))],
    worn: () => [tag("Healthy disc", -1, 2, v(0.1, -1.58, 0.45)), tag("Thin, worn disc", -1, 1, v(0.19, -1.9, 0.24), true), tag("Extra bone", -1, 1, v(0.1, -1.975, 0.37), true), tag("Less room", 1, 1, v(0.2, -1.85, -0.03), true), tag("Nerve", 1, 1, v(0.3, -2.1, -0.02))],
    fracture: () => [tag("Collapsed bone", -1, 5, v(0.06, -0.82, 0.42), true), tag("Healthy bone", -1, 4, v(0.1, -1.06, 0.46)), tag("Tips forward", 1, 7, v(0.05, -0.2, -0.2), true)],
    scoliosis: () => [tag("Curve to one side", 1, 10, v(-0.2, 0.52, -0.2), true), tag("Bones also turn", -1, 9, v(0, 0.3, -0.6), true), tag("Second, smaller curve", -1, 3, v(0.3, -1.45, -0.1)), tag("Sacrum", 1, 0, v(-0.3, -2.6, -0.3))],
  };
  const tags = labels(host, camera, () => (parts.L5 && settled ? SHOW[name]() : []));
  const cutTo = (plane, normal, point) => plane.setFromNormalAndCoplanarPoint(normal, point).applyMatrix4(spine.matrixWorld);

  return {
    set(next) {
      const far = Math.abs((STATE[next].size || BASE.size) - k.size) > 1; // near and far views: shrink away, then come back with the other pieces
      name = next; tween?.kill(); settled = calm; clock = 0; const { show, ...to } = { ...BASE, ...STATE[next] }, ease = "power2.inOut", onUpdate = () => { apply(); if (tween?.time() > (far ? 1.4 : 1)) settled = true; };
      tween = gsap.timeline({ onUpdate, onComplete: () => { settled = true; apply(); } });
      if (calm) { shown = show; tween.to(k, { ...to, duration: 0 }); } else if (far || show[1] !== shown[1]) {
        tween.to(k, { size: to.size > k.size ? k.size * 1.25 : k.size * 0.7, duration: 0.3, ease: "power2.in" }).to(host.querySelector("canvas") || {}, { opacity: 0, duration: 0.3 }, 0)
          .call(() => { shown = show; Object.assign(k, { ...to, slip: 0, crush: 0, curve: 0, wear: to.wear, size: to.size * 0.86 }); })
          .to(k, { size: to.size, duration: 0.8, ease: "power2.out" }).to(host.querySelector("canvas") || {}, { opacity: 1, duration: 0.45 }, "<").to(k, { slip: to.slip, crush: to.crush, curve: to.curve, duration: 1.6, ease }, "-=0.35");
      } else { shown = show; gsap.set(host.querySelector("canvas") || {}, { opacity: 1 }); tween.to(k, { ...to, duration: 1.5, ease }); }
      gsap.to(camera.position, { x: 0, y: 0.4, z: 17, duration: calm ? 0 : 1, ease, overwrite: true });
    },
    frame(t) {
      const dt = Math.min(0.05, t - last); last = t; if (!calm) clock += dt;
      const wave = calm ? 0.3 : (1 - Math.cos(clock * 0.9)) / 2, beat = calm ? 0.8 : 0.65 + 0.35 * Math.sin(clock * 3);
      pose(k.bend + k.swing * wave); spine.updateMatrixWorld();
      if (parts.open) { parts.open.morphTargetInfluences[0] = k.slip * (calm ? 1 : 0.9 + 0.1 * wave); parts.nerveL5l.material.color.lerpColors(white, hot, k.slip * (0.6 + 0.4 * beat)); parts.nerveL4l.material.color.lerpColors(white, hot, 0.6 * k.wear * beat); }
      cutTo(half, v(-1, 0), v(k.cut > 0.5 ? 0 : 99, 0)); shown === STATE.slipped.show ? cutTo(roof, v(0, -0.947, -0.32), v(0, -1.81, 0.208)) : cutTo(roof, v(0, -1), v(0, shown[1] === 24 ? 99 : shown === STATE.fracture.show ? 0.12 : SLICE.top)); cutTo(floor, v(0, 1), v(0, shown[0] > 1 ? -1.62 : shown[0] ? -2.2 : -99));
      tags.update();
    },
    stop() { gone = true; tween?.kill(); gsap.killTweensOf(camera.position); skeleton.dispose(); tags.remove(); },
  };
}

export default function Spine3D({ start = "normal" }) {
  const [name, setName] = useState(start), [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 17 });
  useEffect(() => { const el = host.current, gone = () => setLost(true); el?.addEventListener("lost", gone); return () => el?.removeEventListener("lost", gone); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a spine: ${SPINE[name][0]}`} />
      <div className="ex-chips">{Object.entries(SPINE).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>
      <div aria-live="polite" className="ex-text"><strong>{SPINE[name][0]}</strong><p>{SPINE[name][1]}</p></div>
      <p className="ex-note">A model to explain, not this patient's spine or scan. The ribs, muscles and ligaments are left out. Drag to turn it. Anatomy: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), adapted; the nerves, the inside of the discs and the changes are drawn.</p>
    </div>
  );
}
