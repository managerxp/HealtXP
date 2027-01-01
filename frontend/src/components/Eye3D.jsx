// A left eye to explain with: whole and looking around, cut level through the middle, and the back of it as an eye doctor sees it.
// The round layers are made here from average human sizes; the muscles and the painted surfaces come from blender/make_eye.py, which uses the same sizes.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import musclesUrl from "../assets/models/eye/muscles.glb?url";
import irisUrl from "../assets/models/eye/iris.webp";
import irisHeightUrl from "../assets/models/eye/iris-height.webp";
import whiteUrl from "../assets/models/eye/white.webp";
import sectionUrl from "../assets/models/eye/section.webp";
import nerveUrl from "../assets/models/eye/nerve.webp";
import nerveIllUrl from "../assets/models/eye/nerve-glaucoma.webp";
import wideUrl from "../assets/models/eye/back-wide.webp";
import backUrl from "../assets/models/eye/back.webp";
import diabetesUrl from "../assets/models/eye/back-diabetes.webp";
import maculaUrl from "../assets/models/eye/back-macula.webp";
import { pbr, still, useStage } from "./stage3d";
import { EYE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, clamp, lerp, degToRad: rad } = THREE.MathUtils;
// millimetres from the middle of the eye: x to the temple, y up, z to the front. The same numbers as in make_eye.py
const BALL = 12, LIMB = 5.9, CORNEA = 7.8, CZ = 5.35, LAYER = 0.34, ORA = 120, DISC = 15.5, PUPIL = 2, IRIS = 5.8;
const thick = (a) => 0.55 + 0.45 * smoothstep(a, 95, 175) + 0.25 * (1 - smoothstep(a, 32, 60)); // the white, by degrees from the front
const inner = (back) => BALL - thick(180 - back) - 2 * LAYER; // the retina's own face, by degrees from the back
const toward = (back, round) => v(Math.sin(back) * Math.cos(round), Math.sin(back) * Math.sin(round), -Math.cos(back)); // both in radians
const HEAD = toward(rad(DISC), Math.PI), NERVE = HEAD.clone().multiplyScalar(inner(DISC)); // where the nerve leaves
const wall = (x, y, s = 1) => { const a = Math.hypot(x, y); return toward(rad(a), Math.atan2(y, x)).multiplyScalar(inner(a) * s); }; // degrees from the point of sharpest sight

const lifted = (x, y) => { // how far the retina has come away there, in mm
  const near = 1 - Math.hypot((x - 64) / 54, (y + 22) / 62), on = smoothstep(near, 0, 0.6) * smoothstep(ORA - Math.hypot(x, y), 0, 14);
  return on * (4.3 + 0.42 * Math.sin(y * 0.16 + x * 0.05) + 0.25 * Math.sin(x * 0.21 - y * 0.09));
};
const hollow = (x, y, ill) => { // the dip in the nerve head, in mm
  const d = Math.hypot((x + DISC) / 3.95, y / 4.3);
  return ill ? 1.02 * (1 - smoothstep(d, 0.55, 0.97)) : 0.34 * (1 - smoothstep(d, 0.2, 0.5));
};

// "cut" slides a level cut down from the top, "front" takes the front half off; turn = how the eye is held; look = the point in the middle of the picture
const BASE = { cut: 0, front: 0, whole: 0, cloud: 0, iol: 0, lens: 1, cup: 0, sick: 0, peel: 0, light: 0, size: 0.3, rx: 0, ry: 0, x: 0, y: 0, z: 0 };
const OPEN = { cut: 1, light: 1, rx: 0.92, ry: -1.18, size: 0.298, z: -0.6 }, FACE = { front: 1, size: 0.95, x: -1, z: -8, rx: 0, ry: 0 };
const STATE = {
  normal: { whole: 1, rx: 0.2, ry: -0.74, size: 0.25, x: -2, z: -6 }, inside: OPEN,
  cataract: { ...OPEN, cloud: 1, rx: 0.72, ry: -0.98, size: 0.36, z: 2 }, iol: { ...OPEN, iol: 1, lens: 0, rx: 0.72, ry: -0.98, size: 0.44, z: 4.5 },
  glaucoma: { ...OPEN, cup: 1, light: 0, rx: 0.95, ry: -0.75, size: 0.8, x: -3.3, z: -11.3 },
  retinopathy: { ...FACE, sick: 1 }, macula: { ...FACE, sick: 1 }, detachment: { ...OPEN, peel: 1, light: 0, rx: 0.82, ry: 1.25, size: 0.33, x: 1 },
};
const kind = (s) => (s.whole ? "whole" : s.front ? "face" : s.size > 0.7 ? "nerve" : "cut");

function build(world, camera, controls, host) {
  const calm = still(), eye = new THREE.Group(), globe = new THREE.Group(), k = { ...BASE, ...STATE.normal }, loader = new THREE.TextureLoader(), look = { value: new THREE.Matrix3() };
  world.add(eye); eye.add(globe); world.environmentIntensity = 0.5;
  controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1; controls.minPolarAngle = 0.7; controls.maxPolarAngle = 2.3;
  const rim = new THREE.DirectionalLight("#cfe4ff", 0.9); rim.position.set(-6, 4, -3); world.add(rim);
  const cut = { cutY: { value: 18 }, cutZ: { value: 40 } }; // what lies above or in front of these is not drawn
  const clip = (s) => {
    Object.assign(s.uniforms, cut);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vClip;").replace("#include <project_vertex>", "vClip = transformed;\n#include <project_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vClip; uniform float cutY, cutZ;").replace("#include <clipping_planes_fragment>", "if (vClip.y > cutY || vClip.z > cutZ) discard;");
  };
  let name = "normal", settled = true, tween, gone = false, clock = 0, last = 0;
  const lost = () => !gone && host.dispatchEvent(new Event("lost"));
  const paint = (url, colour = true) => { const t = loader.load(url, undefined, undefined, lost); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const put = (geometry, material, parent = globe) => { const m = new THREE.Mesh(geometry, material); parent.add(m); return m; };
  const skin = (o) => { const m = pbr({ side: THREE.DoubleSide, forceSinglePass: true, ...o }); m.onBeforeCompile = clip; m.customProgramCacheKey = () => "clip"; return m; };

  // a round layer: rings from the back (or front) pole, closer together near the pole
  function bowl(rings, round, to, point, from = 0) {
    const p = [], uv = [], index = [], q = v(0, 0);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= round; j++) {
      const t = i / rings; point(from + (to - from) * t ** 1.25, (j / round) * 2 * Math.PI, q); p.push(q.x, q.y, q.z); uv.push(j / round, 1 - t ** 1.25);
      if (i && j) { const a = i * (round + 1) + j; index.push(a - round - 2, a - 1, a, a - round - 2, a, a - round - 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  const other = (base, changed) => { (base.morphAttributes.position ||= []).push(changed.attributes.position); (base.morphAttributes.normal ||= []).push(changed.attributes.normal); changed.dispose(); };

  // the white of the eye, and the clear window in front
  const limb = Math.asin(LIMB / BALL);
  const white = put(bowl(70, 128, Math.PI, (a, r, q) => q.copy(toward(Math.PI - a, r)).multiplyScalar(BALL), limb * 0.97), skin({ map: paint(whiteUrl), roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12 }));
  white.geometry.attributes.uv.array.forEach((_, i, a) => { if (i % 2) { const deg = (1 - a[i]) * 180; a[i] = clamp(1 - deg / 92, 0.002, 1); } });
  const windowAt = (r, q, a, ball, at) => q.set(ball * Math.sin(a) * Math.cos(r), ball * Math.sin(a) * Math.sin(r), at + ball * Math.cos(a));
  const edge = Math.asin(LIMB / CORNEA);
  const clear = new THREE.ShaderMaterial({ // almost invisible from the front, with the shine of a window on it
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { shine: { value: 1 }, ...cut },
    vertexShader: "varying vec3 n, e, vClip; void main(){ vClip = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition; }",
    fragmentShader: `uniform float shine, cutY, cutZ; varying vec3 n, e, vClip; void main(){
      if (vClip.y > cutY || vClip.z > cutZ) discard;
      vec3 N = normalize(n), E = normalize(e); if (dot(N, E) < 0.0) N = -N; float rim = pow(1.0 - dot(N, E), 2.6);
      vec3 r = reflect(-E, N); vec2 w = vec2(r.x + 0.42, r.y - 0.52); float pane = smoothstep(0.17, 0.13, abs(w.x)) * smoothstep(0.20, 0.16, abs(w.y)) * smoothstep(0.008, 0.016, abs(w.x)) * smoothstep(0.008, 0.016, abs(w.y));
      float low = smoothstep(0.35, 0.0, length(vec2(r.x - 0.5, r.y + 0.55) * vec2(1.0, 1.6))) * 0.13;
      gl_FragColor = vec4(mix(vec3(0.70, 0.87, 0.95), vec3(1.0), pane), 0.035 + rim * 0.5 + (pane * 0.72 + low) * shine); }`,
  });
  const cornea = put(bowl(40, 96, edge, (a, r, q) => windowAt(r, q, a, CORNEA, CZ)), clear); cornea.renderOrder = 6;

  // the coloured part, its back, and the dark behind the pupil
  const disc = (pupil, z) => bowl(28, 160, 1, (t, r, q) => { const d = lerp(pupil, IRIS, t); q.set(d * Math.cos(r), d * Math.sin(r), z + 0.13 * Math.sin(t * Math.PI) - 0.05 * (1 - t)); });
  const irisShape = disc(PUPIL, 9.98); other(irisShape, disc(1.35, 9.98));
  const height = paint(irisHeightUrl, false);
  const iris = put(irisShape, skin({ map: paint(irisUrl), bumpMap: height, bumpScale: 2.2, roughness: 0.55, clearcoat: 0.15 })); iris.morphTargetInfluences = [0];
  const shade = put(disc(PUPIL - 0.01, 9.60), skin({ color: "#1c100b", roughness: 0.9, clearcoat: 0 }));
  const dark = put(new THREE.CircleGeometry(4, 48), new THREE.MeshBasicMaterial({ color: "#050404" })); dark.position.z = 9.52;

  // the layer of blood vessels, and the ring that holds and focuses the lens
  const under = put(bowl(60, 96, rad(122), (a, r, q) => q.copy(toward(a, r)).multiplyScalar(inner((a * 180) / Math.PI) + LAYER * 0.9)), skin({ color: "#6d1c12", roughness: 0.75, clearcoat: 0.1 }));
  const ringShape = bowl(46, 432, 62, (a, r, q) => { // a: degrees from the front
    const s = clamp((62 - a) / 29, 0, 1), deep = 0.36 + 1.95 * smoothstep(s, 0.35, 0.8) * (1 - smoothstep(s, 0.93, 1.06)), fold = smoothstep(s, 0.42, 0.7) * (1 - smoothstep(s, 0.95, 1.02));
    q.copy(toward(Math.PI - rad(a), r)).multiplyScalar(BALL - thick(a) - deep + 0.34 * fold * (0.5 + 0.5 * Math.cos(r * 72)) ** 1.5);
  }, 33);
  const tint = new Float32Array(ringShape.attributes.position.count * 3), pale = new THREE.Color("#9a5b45"), deepBrown = new THREE.Color("#2b130e"), c = new THREE.Color();
  for (let i = 0; i < tint.length / 3; i++) { const r = ringShape.attributes.uv.getX(i) * 2 * Math.PI, t = 1 - ringShape.attributes.uv.getY(i); c.lerpColors(deepBrown, pale, (1 - (0.5 + 0.5 * Math.cos(r * 72))) * (1 - smoothstep(t, 0.3, 0.75)) * 0.9).toArray(tint, i * 3); }
  ringShape.setAttribute("color", new THREE.BufferAttribute(tint, 3));
  const ring = put(ringShape, skin({ vertexColors: true, roughness: 0.5, clearcoat: 0.4 }));

  // the retina, painted as an eye doctor sees it
  const ill = { retinopathy: diabetesUrl, macula: maculaUrl }, pictures = {}, seen = { wide: { value: paint(wideUrl) }, near: { value: paint(backUrl) }, sickly: { value: null }, sick: { value: 0 }, cup: { value: 0 }, spot: { value: 0 }, fog: { value: 0 }, peel: { value: 0 } };
  seen.sickly.value = seen.near.value;
  const painted = (m) => {
    m.onBeforeCompile = (s) => {
      clip(s); Object.assign(s.uniforms, seen);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot; uniform sampler2D wide, near, sickly; uniform float sick, cup, spot, fog, peel; vec3 shine;")
        .replace("#include <color_fragment>", `
          vec3 d = normalize(vSpot); vec2 at = normalize(d.xy + 1e-6) * degrees(acos(clamp(-d.z, -1.0, 1.0)));
          float hole = length((at - vec2(88.0, -24.0)) * vec2(1.0, 0.55) + vec2(0.06 * at.y * at.y * 0.1, 0.0));
          if (peel > 0.5 && hole < 6.5) discard;
          vec2 a = at / 236.0 + 0.5, b = (at + vec2(3.0, 0.0)) / 60.0 + 0.5; float in2 = smoothstep(0.0, 0.2, min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)));
          vec4 gx = vec4(dFdx(a), dFdx(b)), gy = vec4(dFdy(a), dFdy(b));
          vec3 col = mix(textureGrad(wide, a, gx.xy, gy.xy).rgb, mix(textureGrad(near, b, gx.zw, gy.zw).rgb, textureGrad(sickly, b, gx.zw, gy.zw).rgb, sick), in2);
          float head = length((at + vec2(15.5, 0.0)) / vec2(2.75, 3.15));
          col = mix(col, mix(vec3(0.95, 0.84, 0.66), col, 0.25), cup * smoothstep(0.98, 0.80, head));
          col = mix(col, vec3(0.46, 0.20, 0.09), cup * smoothstep(0.10, 0.0, abs(head - 1.02)) * 0.5);
          col = mix(col, vec3(0.80, 0.52, 0.40), peel * smoothstep(0.0, 0.5, 1.0 - length((at - vec2(64.0, -22.0)) / vec2(54.0, 62.0))) * 0.55);
          col = mix(col, vec3(0.40, 0.03, 0.02), peel * smoothstep(8.0, 6.5, hole));
          float r = length(at); shine = vec3(1.0, 0.93, 0.66) * (spot * (1.0 - fog) * (exp(-r * r / 1.6) * 1.3 + exp(-r * r / 40.0) * 0.16) + spot * fog * exp(-r * r / 900.0) * 0.16);
          diffuseColor.rgb *= col;`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * 0.16 + shine;");
    };
    m.customProgramCacheKey = () => "retina"; return m;
  };
  const sheet = (peel, sickCup) => bowl(190, 240, rad(ORA), (a, r, q) => { const deg = (a * 180) / Math.PI, x = deg * Math.cos(r), y = deg * Math.sin(r); q.copy(toward(a, r)).multiplyScalar(inner(deg) + hollow(x, y, sickCup) - (peel ? lifted(x, y) : 0)); });
  const retinaShape = sheet(false, false); other(retinaShape, sheet(true, false)); other(retinaShape, sheet(false, true));
  const retina = put(retinaShape, painted(skin({ roughness: 0.72, clearcoat: 0.06 }))); retina.morphTargetInfluences = [0, 0];

  // what the level cut shows
  const flat = (url, w, h, o = {}) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paint(url), transparent: true, alphaTest: 0.02, roughness: 0.6, side: THREE.DoubleSide, forceSinglePass: true, ...o })); };
  const section = flat(sectionUrl, 27.2, 27.2, {}); globe.add(section);
  section.geometry.attributes.uv.array.forEach((x, i, a) => { if (i % 2 === 0) a[i] = 1 - x; }); // front at the top of the picture, temple on its right
  const strip = (peel) => { // the edge of the retina along the cut, which has to move with it
    const p = [], col = [], index = [], shades = [["#f0c08c", 0], ["#df8b62", 0.3], ["#a84d49", 0.45], ["#d98560", 0.6], ["#2f120c", 1]].map(([h, t]) => [new THREE.Color(h), t]); let n = 0;
    for (const [from, to] of [[-ORA, -DISC - 9.5], [-DISC + 9.5, ORA]]) { const start = n; for (let i = 0; i <= 260; i++) { const deg = lerp(from, to, i / 260), d = toward(rad(Math.abs(deg)), deg < 0 ? Math.PI : 0); for (const [h, t] of shades) { const r = inner(Math.abs(deg)) + LAYER * t - (peel ? lifted(deg, 0) : 0); p.push(d.x * r, 0.03, d.z * r); col.push(h.r, h.g, h.b); if (i && t) index.push(n - 6, n - 5, n, n - 6, n, n - 1); n++; } } void start; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  };
  const edgeShape = strip(false); other(edgeShape, strip(true));
  const line = put(edgeShape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })); line.morphTargetInfluences = [0];
  const stalk = [nerveUrl, nerveIllUrl].map((url, i) => { // the nerve, cut through
    const m = flat(url, 720 * 0.0112, 1000 * 0.0112, { depthWrite: false });
    const turn = new THREE.Group(); turn.rotation.y = rad(DISC); m.position.set(0, 0.05 + i * 0.02, 1.2 - 5.6); turn.position.copy(NERVE); turn.add(m); globe.add(turn); m.renderOrder = 2 + i; return m;
  });
  const rings = put(new THREE.RingGeometry(1, 2, 128, 3), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); { // the edge left when the front half is taken off
    const p = rings.geometry.attributes.position, ri = inner(82), radii = [ri, ri + LAYER, ri + 2 * LAYER, BALL], cols = ["#d98560", "#5b140d", "#e6dcc8", "#efe8d8"].map((h) => new THREE.Color(h)), col = [];
    for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 129), d = Math.hypot(p.getX(i), p.getY(i)); p.setXY(i, (p.getX(i) / d) * radii[row], (p.getY(i) / d) * radii[row]); col.push(...cols[row].toArray()); }
    rings.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); rings.position.z = 1.5;
  }

  // the nerve itself, behind the eye, and the muscles; the part on the ball turns with it
  const turning = (m) => {
    m.onBeforeCompile = (s) => { s.uniforms.look = look; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform mat3 look; attribute float hold; varying vec3 vSpot;").replace("#include <begin_vertex>", "vSpot = position; vec3 transformed = mix(position, look * position, hold);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot; uniform mat3 look;").replace("#include <color_fragment>", "#include <color_fragment>\n#ifdef USE_COLOR\n float across = sin(atan(vSpot.y, vSpot.x) * 95.0 + sin(vSpot.z * 0.9) * 0.7) * sin(atan(vSpot.y, vSpot.x) * 41.0 + 1.7); diffuseColor.rgb *= 1.0 + 0.20 * across;\n#endif"); };
    m.customProgramCacheKey = () => "turns"; return m;
  };
  const held = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count), q = v(0, 0); for (let i = 0; i < p.count; i++) a[i] = f(q.fromBufferAttribute(p, i)); g.setAttribute("hold", new THREE.BufferAttribute(a, 1)); return g; };
  const root = HEAD.clone().multiplyScalar(11.2), cord = new THREE.CatmullRomCurve3([root, HEAD.clone().multiplyScalar(15), v(-7.2, 0.3, -19), v(-11.5, 1.6, -25), v(-15, 2.8, -30)]);
  const flesh = turning(skin({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 })), tube = held(new THREE.TubeGeometry(cord, 60, 1.72, 28), (q) => 1 - smoothstep(q.distanceTo(root), 0, 14));
  const sheath = new THREE.Color("#dccba6"); tube.setAttribute("color", new THREE.BufferAttribute(new Float32Array(tube.attributes.position.count * 3).map((_, i) => sheath.toArray()[i % 3]), 3));
  const nerve = put(tube, flesh, eye);
  const stub = new THREE.CylinderGeometry(1.72, 1.72, 9.2, 40, 1, true); stub.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), HEAD)); stub.translate(...HEAD.clone().multiplyScalar(16).toArray());
  const short = put(stub, skin({ color: "#dccba6", roughness: 0.55 }));
  const muscles = new THREE.Group(); eye.add(muscles);
  new GLTFLoader().load(musclesUrl, (file) => {
    if (gone) return;
    file.scene.traverse((o) => { if (o.isMesh) put(held(o.geometry, (q) => (1 - smoothstep(q.length() - BALL, 0.6, 5)) * smoothstep(q.z, -11, 1)), flesh, muscles); });
  }, undefined, lost);

  // the lens: clear, or cloudy from its middle outwards
  const LZ = 7.9, half = (r, tall) => tall * Math.max(0, 1 - (r / 4.6) ** 2.3) ** 0.62;
  const lensShape = (() => { const pts = []; for (let i = 0; i <= 40; i++) { const r = 4.6 * Math.sin((i / 40) * Math.PI / 2); pts.push(new THREE.Vector2(r, half(r, 1.62))); } for (let i = 39; i >= 0; i--) { const r = 4.6 * Math.sin((i / 40) * Math.PI / 2); pts.push(new THREE.Vector2(r, -half(r, 2.4))); } const g = new THREE.LatheGeometry(pts.reverse(), 96); g.rotateX(Math.PI / 2); return g; })();
  const cloud = { value: 0 }, bag = { value: 0 };
  const lens = put(lensShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { cloud, bag },
    vertexShader: "varying vec3 n, e, p; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); p = position; n = normalize(normalMatrix * normal); e = -m.xyz; gl_Position = projectionMatrix * m; }",
    fragmentShader: `uniform float cloud, bag; varying vec3 n, e, p;
      float h(vec3 q){ q = fract(q * 0.3183 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
      float g(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 N = normalize(n), E = normalize(e); float back = dot(N, E) < 0.0 ? 1.0 : 0.0; if (back > 0.5) N = -N;
        float edge = 1.0 - dot(N, E), r = length(p.xy), round = atan(p.y, p.x);
        if (bag > 0.5 && p.z > 0.0 && r < 2.6) discard;
        vec3 R = reflect(-E, N); float spec = pow(max(dot(R, normalize(vec3(-0.35, 0.6, 0.7))), 0.0), 60.0) + 0.5 * pow(max(dot(R, normalize(vec3(0.5, 0.2, 0.8))), 0.0), 24.0);
        float clearA = mix(0.10 + 0.55 * pow(edge, 2.0), 0.05 + 0.5 * pow(edge, 2.5), bag); vec3 clearC = mix(vec3(0.66, 0.86, 0.95), vec3(0.90, 0.95, 1.0), pow(edge, 2.0));
        float spokes = smoothstep(0.35, 0.95, sin(round * 11.0 + g(p * 1.3) * 5.0) * 0.5 + 0.5) * smoothstep(1.2, 4.2, r), mottled = g(p * 1.1) * 0.6 + g(p * 3.1) * 0.4, core = smoothstep(4.4, 0.6, r);
        vec3 C = mix(vec3(0.80, 0.77, 0.68), vec3(0.72, 0.50, 0.22), core * 0.75); C = mix(C, vec3(0.95, 0.94, 0.89), spokes * 0.75 + 0.18 * mottled); C *= 0.58 + 0.50 * max(dot(N, normalize(vec3(-0.2, 0.7, 0.7))), 0.0);
        gl_FragColor = vec4(mix(clearC, C, cloud) + spec * (1.0 - 0.5 * cloud), clamp(mix(clearA, 0.80 + 0.16 * mottled, cloud) + spec * 0.6, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); lens.position.z = LZ; lens.renderOrder = 4;
  const threads = []; for (let i = 0; i < 144; i++) { // the fine threads it hangs on
    const r = ((i + 0.5) / 144) * 2 * Math.PI, up = (i % 3) - 1, a = v(Math.cos(r) * 4.5, Math.sin(r) * 4.5, LZ + up * 0.5), b = toward(Math.PI - rad(42 + up * 3), r).multiplyScalar(9.15), g = new THREE.CylinderGeometry(0.022, 0.022, a.distanceTo(b), 4, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); threads.push(g);
  }
  const web = put(mergeGeometries(threads), skin({ color: "#dfe9ee", transparent: true, opacity: 0.55, roughness: 0.3 })); threads.forEach((g) => g.dispose());
  // the new lens with its two springy arms, 13 mm from tip to tip
  const iol = new THREE.Group(); globe.add(iol); iol.position.z = LZ - 0.25;
  const plastic = pbr({ color: "#a9dcf2", transparent: true, opacity: 0.55, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }), optic = new THREE.SphereGeometry(3, 64, 32); optic.scale(1, 1, 0.2);
  put(optic, plastic, iol).renderOrder = 5; const lip = put(new THREE.TorusGeometry(3, 0.05, 10, 96), pbr({ color: "#d9f2ff", roughness: 0.1 }), iol); lip.renderOrder = 5;
  for (const s of [0, Math.PI]) { const arm = new THREE.CatmullRomCurve3([[2.95, 0.35], [3.9, 1.1], [4.35, 2.2], [3.95, 3.35], [2.9, 4.15], [1.7, 4.45]].map(([x, y]) => v(x, y * 0.82))); put(new THREE.TubeGeometry(arm, 50, 0.13, 10), pbr({ color: "#c6e9f8", roughness: 0.12 }), iol).rotation.z = s; }

  // light: a soft beam that meets in a point, or is scattered by a cloudy lens
  const beam = { time: { value: 0 }, fog: { value: 0 }, on: { value: 0 } }, far = -inner(0) + 0.1, shape = [[1.75, 34], [1.75, 13], [1.66, 12], [1.5, 9.4], [1.3, 5.5], [0.66, -2.3], [0.04, far]];
  const pts = []; for (let i = 1; i < shape.length; i++) for (let j = i > 1 ? 1 : 0; j <= 14; j++) { const t = j / 14, [a, b] = [shape[i - 1], shape[i]]; pts.push(new THREE.Vector2(lerp(a[0], b[0], t), lerp(a[1], b[1], t))); }
  const cone = new THREE.LatheGeometry(pts, 64); cone.rotateX(Math.PI / 2);
  const rays = put(cone, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: beam,
    vertexShader: "uniform float fog; varying vec3 n, e, p; varying float q; void main(){ vec3 w = position; q = smoothstep(5.5, -10.0, w.z); w.xy = mix(w.xy, normalize(w.xy + 1e-5) * mix(1.3, 7.0, q), fog * step(w.z, 5.5)); p = w; vec4 m = modelViewMatrix * vec4(w, 1.0); n = normalize(normalMatrix * vec3(normalize(w.xy + 1e-5), 0.0)); e = -m.xyz; gl_Position = projectionMatrix * m; }",
    fragmentShader: "uniform float time, fog, on; varying vec3 n, e, p; varying float q; void main(){ float facing = pow(abs(dot(normalize(n), normalize(e))), 1.4), wave = 0.88 + 0.12 * sin(p.z * 1.5 + time * 3.2), start = smoothstep(30.0, 17.0, p.z), after = 1.0 - step(p.z, 9.2) * fog * mix(0.72, 0.97, q); gl_FragColor = vec4(vec3(1.0, 0.90, 0.58), on * facing * wave * start * after * mix(0.24, 0.10, fog) * (1.0 + 1.1 * q * (1.0 - fog))); }",
  })); rays.renderOrder = 7;

  function apply() {
    const open = k.cut > 0.02 || k.front > 0.02, whole = !open, cutDone = k.cut > 0.985;
    iris.morphTargetInfluences[0] = 0; cloud.value = k.cloud * k.lens; seen.fog.value = beam.fog.value = k.cloud; seen.cup.value = k.cup; seen.sick.value = k.sick; seen.peel.value = k.peel; seen.spot.value = beam.on.value = k.light;
    retina.morphTargetInfluences[0] = line.morphTargetInfluences[0] = k.peel; retina.morphTargetInfluences[1] = k.cup;
    muscles.visible = nerve.visible = k.whole > 0.5; short.visible = !muscles.visible; dark.visible = whole;
    section.visible = line.visible = cutDone; stalk[0].visible = cutDone; stalk[1].visible = cutDone && k.cup > 0.01; stalk[1].material.opacity = k.cup; stalk[0].material.opacity = k.cup > 0.99 ? 0 : 1; rings.visible = k.front > 0.985;
    for (const m of [cornea, iris, shade, ring, web]) m.visible = k.front < 0.5;
    rays.visible = k.light > 0.01; clear.uniforms.shine.value = 1 - 0.75 * k.cut;
    bag.value = k.lens < 0.5 ? 1 : 0; lens.visible = open && k.front < 0.5; iol.visible = k.iol > 0.01 && open;
    iol.scale.set(0.35 + 0.65 * k.iol, Math.max(0.02, k.iol), 1); iol.rotation.z = (1 - k.iol) * 1.6 + 0.5; plastic.opacity = 0.55 * k.iol;
    const narrow = camera.aspect < 1.25 ? { whole: 0.92, cut: 0.94, nerve: 0.8, face: 0.95 }[kind(k)] : 1, size = Math.min(k.size * narrow, kind(k) === "cut" && camera.aspect < 1.25 ? 0.335 : 9);
    eye.rotation.set(k.rx, k.ry, 0); eye.scale.setScalar(size); eye.position.set(-k.x, -k.y, -k.z).multiplyScalar(size).applyEuler(eye.rotation);
  }
  const at = (p) => globe.localToWorld(p.clone()), tag = (text, side, p, hot) => ({ text, side, at: at(p), hot });
  const front = (r, deg, z = 10) => v(r * Math.cos(rad(deg)), r * Math.sin(rad(deg)), z), layer = (deg, r) => toward(rad(Math.abs(deg)), deg < 0 ? Math.PI : 0).multiplyScalar(r);
  const SHOW = {
    normal: () => [tag("Pupil", -1, v(-0.6, 0, 9.6)), tag("Iris", -1, front(4, 215, 10.6)), tag("White of the eye", -1, v(1, -9.5, 7.2)), { text: "Muscles", side: 1, at: eye.localToWorld(v(12.6, 1.5, -4)) }],
    inside: () => [tag("Cornea", -1, v(2.5, 0.1, 12.5)), tag("Iris", -1, v(4.4, 0.2, 10)), tag("Lens", -1, v(3.4, 0.6, 7.6)), tag("Retina", 1, layer(62, inner(62) + 0.1)), tag("Macula", 1, v(0.1, 0, -inner(0))), tag("Optic nerve", 1, HEAD.clone().multiplyScalar(16))],
    cataract: () => [tag("Cloudy lens", -1, v(2.4, 1.2, 8.8), true), tag("Cornea", -1, v(3.4, 0.1, 12)), tag("Iris", -1, v(4.6, 0.2, 10)), tag("Scattered light", 1, v(0, 1, -4), true)],
    iol: () => [tag("New lens", -1, v(1.6, 1, 8.1)), tag("Cornea", -1, v(3.4, 0.1, 12)), tag("Old lens bag", 1, v(-3.9, 0.4, 7)), tag("Spring arm", 1, v(-2.6, -0.4, 7.7).applyAxisAngle(v(0, 0, 1), 0))],
    glaucoma: () => [tag("Hollowed nerve head", -1, NERVE.clone().add(HEAD.clone().multiplyScalar(0.7)), true), tag("Lost nerve fibres", 1, HEAD.clone().multiplyScalar(15.5).add(v(1.1, 0, 0)), true), tag("Retina", -1, layer(1, inner(1) + 0.1)), tag("Blood vessels", 1, NERVE.clone().add(v(-0.9, -1.5, 0.6)))],
    retinopathy: () => [tag("Optic nerve", -1, wall(-DISC, -1)), tag("Bleeding", 1, wall(4.5, 11.4), true), tag("Leaked fat", 1, wall(7.6, 2.9), true), tag("Swollen patch", 1, wall(7.6, -9.6), true), tag("Macula", -1, wall(-0.6, 0.1))],
    macula: () => [tag("Optic nerve", -1, wall(-DISC, -1)), tag("Worn patch", 1, wall(1.8, 0), true), tag("Yellow deposits", 1, wall(4.6, -5.2), true), tag("Blood vessels", -1, wall(-10.6, 10.2))],
    detachment: () => [tag("Loose retina", -1, wall(42, -6, 0.64), true), tag("Tear", 1, wall(88, -27, 0.72), true), tag("Healthy retina", -1, layer(-50, inner(50) + 0.1)), tag("Vessel layer", 1, layer(66, 11.2))],
  };
  const tags = labels(host, camera, () => (settled ? SHOW[name]() : []));
  const turn = new THREE.Matrix4();

  return {
    set(next) {
      const to = { ...BASE, ...STATE[next] }, near = kind(to) === kind(k) && !(ill[next] && k.sick > 0.5), canvas = host.querySelector("canvas") || {}, ease = "power2.inOut";
      name = next; tween?.kill(); settled = calm; clock = 0; if (ill[next]) { pictures[next] ||= paint(ill[next]); }
      const swap = () => { if (ill[next]) seen.sickly.value = pictures[next]; }, late = ["cup", "sick", "peel", "cloud", "iol"];
      tween = gsap.timeline({ onUpdate: () => { apply(); if (tween.time() > 1.5) settled = true; }, onComplete: () => { settled = true; apply(); } });
      if (calm) { swap(); tween.to(k, { ...to, duration: 0 }); apply(); } else if (near) { swap(); gsap.set(canvas, { opacity: 1 }); tween.to(k, { ...to, duration: 1.6, ease }); } else {
        const slice = k.whole > 0.5 && to.cut > 0.5; // the first time, show the cut being made
        tween.to(k, { size: k.size * 1.15, duration: 0.3, ease: "power2.in" }).to(canvas, { opacity: 0, duration: 0.3 }, 0)
          .call(() => { swap(); Object.assign(k, to, { size: to.size * 0.9 }); late.forEach((n) => { k[n] = 0; }); if (slice) k.cut = 0.2; })
          .to(k, { size: to.size, duration: 0.9, ease: "power2.out" }).to(canvas, { opacity: 1, duration: 0.45 }, "<").to(k, { cut: to.cut, duration: slice ? 1.1 : 0.01, ease }, "<").to(k, { ...Object.fromEntries(late.map((n) => [n, to[n]])), duration: 1.5, ease }, slice ? "-=0.1" : "-=0.4");
      }
    },
    frame(t) {
      const dt = Math.min(0.05, t - last); last = t; if (!calm) clock += dt;
      beam.time.value = calm ? 0 : t;
      const held2 = k.whole > 0.5 && !calm ? [[0, 0], [0.24, 0.02], [0.24, 0.02], [-0.2, 0.08], [-0.2, 0.08], [0.02, -0.14], [0, 0], [0, 0]] : [[0, 0], [0, 0]], beat = clock / 1.5, i = Math.floor(beat), f = smoothstep(beat - i, 0, 0.28); // quick, as eyes move
      const a = held2[i % held2.length], b = held2[(i + 1) % held2.length]; globe.rotation.set(-lerp(a[1], b[1], f), lerp(a[0], b[0], f), 0);
      iris.morphTargetInfluences[0] = k.whole > 0.5 && !calm ? 0.25 + 0.25 * Math.sin(clock * 0.9) : 0;
      look.value.setFromMatrix4(turn.makeRotationFromEuler(globe.rotation)); eye.updateMatrixWorld();
      cut.cutY.value = lerp(18, 0.001, k.cut); cut.cutZ.value = lerp(40, 1.5, k.front);
      tags.update();
    },
    stop() { gone = true; tween?.kill(); tags.remove(); for (const u of [seen.wide, seen.near]) u.value.dispose(); Object.values(pictures).forEach((p) => p.dispose()); height.dispose(); globe.traverse((o) => o.material?.map?.dispose()); },
  };
}

// only: show this one and leave its choices and words to the page around it
export default function Eye3D({ start = "normal", only }) {
  const [picked, setName] = useState(start), name = only || picked, [lost, setLost] = useState(false);
  const { host, failed } = useStage(build, name, { distance: 17, prepare: true });
  useEffect(() => { const el = host.current, gone = () => setLost(true); el?.addEventListener("lost", gone); return () => el?.removeEventListener("lost", gone); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture of an eye: ${EYE[name][0]}`} />
      {!only && <div className="ex-chips">{Object.entries(EYE).map(([key, [title]]) => <button type="button" key={key} aria-pressed={key === name} onClick={() => setName(key)}>{title}</button>)}</div>}
      {!only && <div aria-live="polite" className="ex-text"><strong>{EYE[name][0]}</strong><p>{EYE[name][1]}</p></div>}
      {!only && <p className="ex-note">A model to explain, not this patient's eye or scan. Drag to turn it. Muscles: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), adapted. The eye itself and the changes are drawn from average human sizes.</p>}
    </div>
  );
}
