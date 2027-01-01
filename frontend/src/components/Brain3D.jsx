// A brain to explain with: whole, its areas, its inside, and what common conditions change.
// Shapes: HuBMAP (blender/make_brain.py). The surface arteries are drawn; everything that moves is worked out here.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/brain.glb?url";
import sliceUrl from "../assets/models/brain-slice.webp";
import { glass, pbr, still, useStage } from "./stage3d";
import { enlargedArtery, WALL } from "./artery3d";
import { BRAIN } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
// places inside the model, printed by make_brain.py. x is the patient's left.
const PUTAMEN = v(1.17, 0.06, 0.71), NIGRA = v(0.45, -0.72, 0.22), FOCUS = v(2.5, -0.7, 0.35);
const SLICE = { y: 0.41, x: [-3.22, 3.26], z: [-3.87, 4.07] };
const turned = (x, y) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, "XYZ"));
const POSE = { side: turned(0.12, -1.13), split: turned(0.06, -1.42), above: turned(0.95, Math.PI) }; // from the left; the cut middle; from above with the face at the top

// split = the near half taken away, cut = sliced across, see = see-through, area = coloured areas, art = the enlarged artery
const BASE = { split: 0, cut: 0, see: 0, area: 0, art: 0, clot: 0, bleed: 0, fire: 0, shrink: 0 };
const STATE = { normal: {}, areas: { area: 1 }, inside: { split: 1 }, clot: { art: 1, clot: 1 }, bleed: { cut: 1, bleed: 1 }, seizure: { fire: 1 }, parkinson: { see: 1 }, dementia: { shrink: 1 } };

const changes = { uArea: { value: 0 }, uClot: { value: 0 }, uFire: { value: 0 }, uRing: { value: 0 }, uShrink: { value: 0 } };
const at3 = (p) => `vec3(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`;
function tissue(material) { // the fourth colour number says which area a point belongs to: see KINDS in make_brain.py
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, changes);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      uniform float uShrink; varying vec3 vRest, vArea; varying float vHind, vGroove, vLeaf;
      vec3 area(float k) {
        if (k < 1.5) return vec3(0.16, 0.33, 0.62); if (k < 2.5) return vec3(0.20, 0.46, 0.22); if (k < 3.5) return vec3(0.66, 0.55, 0.44); if (k < 4.5) return vec3(0.66, 0.13, 0.10);
        if (k < 5.5) return vec3(0.80, 0.36, 0.10); if (k < 6.5) return vec3(0.74, 0.55, 0.12); if (k < 7.5) return vec3(0.40, 0.20, 0.54); if (k < 8.5) return vec3(0.60, 0.36, 0.34);
        if (k < 9.5) return vec3(0.10, 0.44, 0.48); return vec3(0.62, 0.52, 0.42); }`)
      .replace("#include <begin_vertex>", `float k = floor(color.a * 255.0 / 16.0 + 0.02); vRest = position; vArea = area(k); vHind = step(8.5, k); vLeaf = vHind * (1.0 - step(9.5, k)) * smoothstep(0.25, 0.5, abs(position.x));
        vGroove = 1.0 - smoothstep(0.05, 0.19, color.g); vec3 transformed = (position - normal * uShrink * (0.05 + 0.065 * vGroove) * (1.0 - 0.7 * vHind)) * (1.0 - 0.05 * uShrink);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uArea, uClot, uFire, uRing, uShrink; varying vec3 vRest, vArea; varying float vHind, vGroove, vLeaf;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float deep = dot(diffuseColor.rgb, vec3(0.33)) / 0.30; // keep the shading of the folds
        diffuseColor.rgb = mix(diffuseColor.rgb, vArea * clamp(deep, 0.25, 1.15), uArea);
        diffuseColor.rgb *= 1.0 - 0.72 * uShrink * smoothstep(0.1, 0.75, vGroove) * (1.0 - vHind);
        float leaf = sin((vRest.y + 0.16 * vRest.z + 0.1 * sin(vRest.x * 2.0) + 0.05 * sin(vRest.z * 3.0)) * 68.0); // the fine leaves of the cerebellum
        diffuseColor.rgb *= 1.0 - 0.34 * vLeaf * smoothstep(0.1, 0.95, leaf) * (1.0 - smoothstep(0.35, 1.0, fwidth(vRest.y) * 30.0));
        float fed = smoothstep(0.9, 1.5, vRest.x) * (1.0 - smoothstep(1.7, 2.6, vRest.y)) * smoothstep(-1.5, -0.8, vRest.y) * smoothstep(-2.7, -1.9, vRest.z) * (1.0 - vHind);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.085, 0.14) * clamp(deep, 0.3, 1.1), fed * uClot * 0.88);
        float away = length(vRest - ${at3(FOCUS)}), wave = (away - uRing * 5.2) / 0.55, lit = uFire * (1.0 - vHind) * max(exp(-wave * wave) * (1.0 - 0.6 * uRing), 0.9 * exp(-away * away * 1.6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.42, 0.02) * clamp(deep, 0.35, 1.1), lit * 0.9);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.9, 0.34, 0.03) * lit * 0.35;`);
  };
  material.customProgramCacheKey = () => "brain";
  return material;
}

function build(world, camera, controls, host) {
  const calm = still(), brain = new THREE.Group(), k = { ...BASE }, parts = {}, clear = {};
  world.add(brain); world.environmentIntensity = 0.42;
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.8); rim.position.set(-6, 3, -3); world.add(rim);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.4; controls.maxPolarAngle = 2.7;
  const knife = new THREE.Plane(); let name = "normal", gone = false, tween, last = 0, clock = 0.35;

  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const found = []; file.scene.traverse((o) => { if (o.isMesh) found.push(o); });
    for (const { name: key, geometry } of found) {
      const half = key.startsWith("half"), material = pbr({ vertexColors: true, side: half ? THREE.DoubleSide : THREE.FrontSide, roughness: half ? 0.5 : 0.35, clearcoat: half ? 0.35 : 0.6, clearcoatRoughness: 0.4 });
      parts[key] = new THREE.Mesh(geometry, half ? tissue(material) : material); brain.add(parts[key]);
      if (half || key.startsWith("art")) material.clippingPlanes = [knife];
      if (half) { clear[key] = new THREE.Mesh(geometry, glass("#e9b9ae")); clear[key].renderOrder = 2; brain.add(clear[key]); }
    }
    for (const key of ["striatum", "nigra"]) { parts[key].material.emissive.set(key === "nigra" ? "#ff8a1e" : "#8a6cff"); parts[key].material.emissiveIntensity = key === "nigra" ? 0.5 : 0.18; }
    Object.assign(parts.striatum.material, { transparent: true, opacity: 0.38, depthWrite: false }); // so the dopamine arriving inside can be seen
    apply();
  }, undefined, () => host.dispatchEvent(new Event("lost")));

  // the flat slice, and the blood that collects in it
  const picture = new THREE.TextureLoader().load(sliceUrl); picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(SLICE.x[1] - SLICE.x[0], SLICE.z[1] - SLICE.z[0]).rotateX(Math.PI / 2), pbr({ map: picture, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.55, clearcoat: 0.25 }));
  face.position.set((SLICE.x[0] + SLICE.x[1]) / 2, SLICE.y, (SLICE.z[0] + SLICE.z[1]) / 2); brain.add(face);
  const pool = new THREE.SphereGeometry(0.78, 64, 40), p = pool.attributes.position, q = v(0, 0);
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); q.multiplyScalar(1 + 0.13 * Math.sin(q.x * 6 + 1) * Math.sin(q.z * 5) + 0.08 * Math.sin(q.y * 9 + q.x * 7)); p.setXYZ(i, q.x * 0.85, q.y * 0.42, q.z * 1.3); }
  pool.computeVertexNormals();
  const blood = new THREE.Mesh(pool, pbr({ color: "#7d0d12", roughness: 0.18, clearcoat: 1 })); blood.position.set(PUTAMEN.x + 0.2, SLICE.y, PUTAMEN.z); brain.add(blood);

  const artery = enlargedArtery(), art = artery.group; world.add(art);
  const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([v(0, 0), v(1, 1)]), new THREE.LineBasicMaterial({ color: "#e6f8fc", transparent: true, opacity: 0.7, depthTest: false })); world.add(link);

  // dopamine on its way from the black cells up to the movement centres, on both sides; in Parkinson's only a little gets there
  const grain = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8), pbr({ color: "#ffd166", emissive: "#ffb020", emissiveIntensity: 0.9 }), 28), spot = new THREE.Object3D(); grain.frustumCulled = false; brain.add(grain);
  const roads = [1, -1].map((s) => new THREE.CatmullRomCurve3([v(NIGRA.x * s, NIGRA.y, NIGRA.z), v(0.6 * s, -0.35, 0.45), v(0.95 * s, -0.05, 0.75), v(PUTAMEN.x * s, 0.25, 0.95)]));

  function apply() {
    const see = k.see > 0.5, split = k.split > 0.5, cut = k.cut > 0.5, tall = camera.aspect < 1.25;
    for (const [key, m] of Object.entries(parts)) m.visible = key.startsWith("half") || key.startsWith("art") ? !see && !(split && key.endsWith("L")) : ["striatum", "nigra"].includes(key) && see;
    for (const m of Object.values(clear)) m.visible = see || k.shrink > 0.5; // around a shrunken brain it shows the healthy size
    face.visible = cut; blood.visible = cut && k.bleed > 0.02; blood.scale.setScalar(Math.max(0.001, smooth(k.bleed, 0.5, 1)));
    grain.visible = see;
    brain.quaternion.copy(POSE.side).slerp(POSE.split, k.split); brain.quaternion.slerp(POSE.above, k.cut);
    brain.position.set(-1.9 * (tall ? 0 : k.art), -0.15 - (tall ? 1.3 * k.art : 0.35 * k.art) + 0.25 * k.cut, 0); brain.scale.setScalar(1.06 * (1 - 0.08 * k.art) * (1 + 0.06 * k.cut));
    art.position.set(tall ? 0.7 : 4.2, tall ? 4.5 : 2.5, 1.2); art.visible = k.art > 0.02; art.scale.setScalar(Math.max(0.001, 1.25 * k.art)); artery.set({ plaque: 0.35, clot: k.clot });
    changes.uArea.value = k.area; changes.uClot.value = k.clot; changes.uFire.value = k.fire; changes.uShrink.value = k.shrink;
    if (parts.arteriesL) { parts.arteriesL.material.color.set("#ffffff").lerp(new THREE.Color("#3b2531"), k.clot * 0.8); for (const key of ["arteriesL", "arteriesR"]) { parts[key].scale.setScalar(1 - 0.08 * k.shrink); parts[key].visible &&= k.area < 0.5 && k.shrink < 0.5; } }
  }

  const inBrain = (at) => brain.localToWorld(at.clone()), tag = (text, side, at, hot) => ({ text, side, at: inBrain(at), hot });
  const SHOW = {
    normal: () => [tag("Front", -1, v(1.4, 0.9, 3.0)), tag("Cerebrum: thinking and moving", 1, v(2.0, 2.1, -1.0)), tag("Cerebellum: balance", 1, v(2.0, -2.3, -1.9)), tag("Brainstem: breathing, heartbeat", -1, v(0.5, -2.6, 0.1))],
    areas: () => [tag("Planning, behaviour", -1, v(1.9, 1.6, 1.9)), tag("Speech", -1, v(2.5, 0.55, 1.45)), tag("Hearing, memory", -1, v(2.7, -0.9, 0.6)), tag("Movement", 1, v(1.8, 2.5, -0.35)), tag("Touch", 1, v(2.2, 1.95, -0.95)), tag("Space, attention", 1, v(2.0, 1.2, -2.0)), tag("Sight", 1, v(1.5, -0.7, -3.1)), tag("Balance", 1, v(1.9, -2.3, -1.9))],
    inside: () => [tag("Folded surface (grey matter)", -1, v(-0.25, 2.2, 1.9)), tag("Brainstem", -1, v(-0.05, -2.2, 0.15)), tag("Bridge between the halves", 1, v(0, 1.0, -0.6)), tag("Thalamus: relay station", -1, v(-0.05, 0.1, -0.1)), tag("Cerebellum", 1, v(-0.05, -1.7, -1.6))],
    clot: () => [tag("Part without blood", -1, v(2.5, 0.5, 0.9), true), { text: "Clot blocks the artery", side: 1, at: art.localToWorld(camera.aspect < 1.25 ? v(-0.95, -0.6, 0.1) : v(0.3, 0.2, 0.1)), hot: true }],
    bleed: () => [tag("Front", 1, v(-0.4, 0.42, 3.4)), tag("Fluid space", 1, v(-0.3, 0.42, 1.1)), tag("Bleeding", -1, v(PUTAMEN.x + 0.3, 0.7, PUTAMEN.z), true), tag("Back", 1, v(-0.5, 0.42, -3.3))],
    seizure: () => [tag("Starts here", -1, FOCUS, true), tag("Spreads", 1, v(2.0, 1.7, -1.3))],
    parkinson: () => [tag("Movement centres", -1, v(PUTAMEN.x, 0.35, 0.9)), tag("Cells that make dopamine", 1, NIGRA, true)],
    dementia: () => [tag("Folds thinner", -1, v(1.9, 1.7, 1.8), true), tag("Grooves wider", 1, v(2.1, 1.2, -1.4), true), tag("Healthy size", 1, v(0.9, 3.0, -0.9))],
  };
  let settled = true;
  const tags = labels(host, camera, () => (parts.halfL && settled ? SHOW[name]() : []));

  return {
    set(next) {
      name = next; tween?.kill(); settled = calm; clock = 0;
      tween = gsap.to(k, { ...BASE, ...STATE[next], duration: calm ? 0 : 1.5, ease: "power2.inOut", onUpdate: () => { apply(); if (tween?.progress() > 0.72) settled = true; }, onComplete: () => { settled = true; apply(); } });
      gsap.to(camera.position, { x: 0, y: 0.4, z: 17, duration: calm ? 0 : 1.2, ease: "power2.inOut", overwrite: true });
    },
    frame(t) {
      const dt = Math.min(0.05, t - last); last = t; if (!calm) clock += dt;
      brain.updateMatrixWorld();
      knife.setFromNormalAndCoplanarPoint(v(0, -1, 0), v(0, k.cut > 0.5 ? SLICE.y : 99, 0)).applyMatrix4(brain.matrixWorld);
      changes.uRing.value = calm ? 0.35 : (clock / 3.2) % 1; // slow on purpose: nothing here may flash
      if (grain.visible) {
        for (let i = 0; i < 28; i++) {
          const u = (i * 0.618 + (calm ? 0 : t * 0.1)) % 1, few = i % 7 < 2; // most are lost on the way
          spot.position.copy(roads[i % 2].getPoint(u)); spot.position.x += Math.sin(i * 5) * 0.07; spot.position.y += Math.cos(i * 3) * 0.06;
          spot.scale.setScalar(Math.max(0.001, smooth(u, 0, 0.08) * (few ? 1 : 1 - smooth(u, 0.1 + 0.25 * ((i * 0.37) % 1), 0.45)))); spot.updateMatrix(); grain.setMatrixAt(i, spot.matrix);
        }
        grain.instanceMatrix.needsUpdate = true;
      }
      if (art.visible) {
        artery.flow(t, dt, 0.4, calm);
        const from = inBrain(v(2.25, 0.0, 1.35)), to = art.localToWorld(v(-WALL, 0.9, 0)), line = link.geometry.attributes.position; line.setXYZ(0, from.x, from.y, from.z); line.setXYZ(1, to.x, to.y, to.z); line.needsUpdate = true;
      }
      link.visible = k.art > 0.9;
      tags.update();
    },
    stop() { gone = true; tween?.kill(); gsap.killTweensOf(camera.position); picture.dispose(); tags.remove(); },
  };
}

// only: show this one and leave its choices and words to the page around it
export default function Brain3D({ start = "normal", only }) {
  const [picked, setName] = useState(start), name = only || picked, [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 17 });
  useEffect(() => { const el = host.current, gone = () => setLost(true); el?.addEventListener("lost", gone); return () => el?.removeEventListener("lost", gone); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of a brain: ${BRAIN[name][0]}`} />
      {!only && <div className="ex-chips">{Object.entries(BRAIN).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>}
      {!only && <div aria-live="polite" className="ex-text"><strong>{BRAIN[name][0]}</strong><p>{BRAIN[name][1]}</p></div>}
      {!only && <p className="ex-note">A model to explain, not this patient's brain or scan. Drag to turn it. Anatomy: HuBMAP Human Reference Atlas (CC BY 4.0), adapted; the surface arteries and the fine lines of the cerebellum are drawn.</p>}
    </div>
  );
}
