// The IVF journey, from growing the eggs to the pregnancy test. The womb is cut open from side to side and seen from the front.
// Womb, tubes and ovaries come from blender/make_ivf.py (centimetres); the egg, the sperm, the embryo and the instruments are made here.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../assets/models/womb.glb?url";
import cutUrl from "../assets/models/womb-cut.webp";
import { glass, grained, pbr, still, useStage } from "./stage3d";
import { IVF, IVF_MORE } from "../utils/explain";
import { labels } from "./labels3d";
import "./Explain.css";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, lerp } = THREE.MathUtils, CM = 0.62; // one centimetre on the stage
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => smoothstep(x, 0, 1);
const mesh = (geometry, material, parent, at) => { const m = new THREE.Mesh(geometry, material); if (at) m.position.copy(at); parent.add(m); return m; };
const ball = (r, material, parent, at, fine = 40) => mesh(new THREE.SphereGeometry(r, fine, Math.round(fine * 0.75)), material, parent, at);
const OVARY = v(4.5, 0.15), DAYS = [1, 2, 3, 5];
// egg sacs on the front of an ovary: place from its middle, full size in cm
const SACS = [[-0.62, 0.3, 0.42, 0.4], [0.18, 0.42, 0.45, 0.44], [0.86, 0.16, 0.3, 0.36], [-0.2, -0.28, 0.58, 0.42], [0.55, -0.34, 0.42, 0.38], [-0.9, -0.2, 0.3, 0.33], [0.3, 0.02, 0.72, 0.27]].map(([x, y, z, r]) => ({ at: v(x, y, z), r }));
const TIP = v(0.72, -5.55, 0.5); // the end of the ultrasound probe, where the needle comes out

// where the camera looks on each step: middle of the picture and distance
const VIEWS = [[v(0, -0.15), 11.3], [v(1.15, -1.25), 11.8], [v(0, 0), 9.2], [v(0, 0), 7.6], [v(0, -1.2), 11.3], [v(0.14, 0.2), 4.5]];

function packed(n, r, spread) { // n cells pressed together in a ball
  const p = Array.from({ length: n }, (_, i) => { const y = 1 - ((i + 0.5) / n) * 2, k = Math.sqrt(1 - y * y), a = i * 2.39996 + 0.6; return v(Math.cos(a) * k, y, Math.sin(a) * k).multiplyScalar(spread); });
  return p.map((at) => ({ at, r }));
}
function hollowBall() { // the outer layer on day 5: one thin skin of flat cells, with a groove where two meet
  const g = new THREE.SphereGeometry(1, 120, 90), p = g.attributes.position, q = v(0, 0), cells = packed(64, 0, 1);
  for (let i = 0; i < p.count; i += 1) {
    q.fromBufferAttribute(p, i); let a = 9, b = 9;
    for (const c of cells) { const d = q.distanceTo(c.at); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    q.multiplyScalar(1.4 + 0.06 * smoothstep(b - a, 0, 0.14)); p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals(); return g;
}
function pipette(length, wide, tip, material) { // drawn glass: a thin end that widens; its tip is at the middle, its body to the right
  const points = [[0, tip * 0.55], [0, tip], [0.05 * length, tip * 1.02], [0.45 * length, lerp(tip, wide, 0.25)], [0.8 * length, wide], [length, wide]].map(([y, x]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(points.slice(1)).getPoints(40), 32), material); m.rotation.z = -Math.PI / 2;
  const g = new THREE.Group(); g.add(m); return g;
}

function build(world, camera, controls, host) {
  let step = 0, part = 0, began = null, since = 0, gone = false, ready = false;
  const lost = () => !gone && host.dispatchEvent(new Event("lost"));
  const body = new THREE.Group(), lab = new THREE.Group(); body.scale.setScalar(CM); world.add(body, lab);

  // ---- the body
  const wet = { color: "#dca79e", vertexColors: true, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 };
  const sides = [1, -1].map((s) => { const g = new THREE.Group(); g.scale.x = s; body.add(g); return g; }); // the left side is the right one in a mirror
  const swell = sides.map((g) => { const o = new THREE.Group(); o.position.copy(OVARY); g.add(o); return o; });
  const picture = new THREE.TextureLoader().load(cutUrl, undefined, undefined, lost); picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = 8;
  const cut = mesh(new THREE.PlaneGeometry(6.6, 10.2), pbr({ color: "#dfaaa0", map: picture, alphaTest: 0.02, alphaToCoverage: true, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.35, side: THREE.DoubleSide }), body, v(0, -1.8, 0.012));
  cut.visible = false;
  new GLTFLoader().load(modelUrl, (file) => {
    if (gone) return;
    const g = {}; file.scene.traverse((o) => { if (o.isMesh) g[o.name] = o.geometry; });
    const flesh = grained(pbr(wet), 5, 0.02), ovary = grained(pbr({ ...wet, color: "#d3a590", roughness: 0.38 }), 7, 0.02), fold = pbr({ ...wet, color: "#f0a89c", emissive: "#5a1c18", emissiveIntensity: 0.35, transparent: true, opacity: 0.75, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false });
    mesh(g.womb, grained(pbr({ ...wet, roughness: 0.62, clearcoat: 0.12 }), 5, 0.03), body); cut.visible = true;
    sides.forEach((s, i) => { mesh(g.tube, flesh, s); mesh(g.fold, fold, s); mesh(g.ovary, ovary, swell[i], OVARY.clone().negate()); });
    ready = true;
  }, undefined, lost);

  const fluid = pbr({ color: "#6f9fb4", roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.62, sheen: 0.4, sheenColor: new THREE.Color("#ffd9cf"), depthWrite: false });
  const rim = glass("#c8ecf7");
  const grainy = pbr({ color: "#ffb640", emissive: "#b06000", emissiveIntensity: 0.7, roughness: 0.5 });
  const sacs = swell.flatMap((o, i) => SACS.map(({ at, r }, n) => {
    const g = new THREE.Group(); g.position.copy(at); o.add(g); const b = ball(r, fluid, g); b.renderOrder = 2; ball(r * 1.02, rim, g).renderOrder = 3;
    const egg = ball(0.085, grainy, g, v(0.25 * r, -0.3 * r, 0.9 * r), 16);
    return { g, egg, n, right: i === 0, r };
  }));
  const steel = pbr({ color: "#dfe5ea", metalness: 0.95, roughness: 0.22 }), plastic = pbr({ color: "#e9edf0", roughness: 0.35 });
  // the probe, with the needle beside it; both point up towards the ovary
  const probe = new THREE.Group(); probe.position.copy(TIP); body.add(probe);
  const wand = mesh(new THREE.CapsuleGeometry(0.42, 5, 12, 32), plastic, probe, v(0, -2.95, 0)); wand.scale.z = 0.8;
  mesh(new THREE.TorusGeometry(0.425, 0.02, 8, 40), pbr({ color: "#7c8b96" }), probe, v(0, -0.75, 0)).rotation.x = Math.PI / 2;
  const needle = new THREE.Group(); needle.position.copy(TIP); body.add(needle);
  const shaft = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 16), steel, needle), point = mesh(new THREE.ConeGeometry(0.045, 0.2, 16), steel, needle);
  const taken = ball(0.08, grainy, body, null, 16), target = v(0, 0), line = v(0, 0), up = v(0, 1);
  // the soft tube for the transfer
  const way = new THREE.CatmullRomCurve3([v(0.5, -14, 0.9), v(0.08, -6.2, 0.2), v(0, -4.9, 0.04), v(0, -3, 0.02), v(0.03, -1, 0.02), v(0.1, 0.45, 0)]);
  const soft = mesh(new THREE.TubeGeometry(way, 160, 0.06, 12), pbr({ color: "#d8f1f6", roughness: 0.2, transparent: true, opacity: 0.85 }), body);
  const sheath = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(0.5, -14, 0.9), v(0.08, -6.2, 0.2), v(0, -4.9, 0.05)]), 50, 0.11, 14), pbr({ color: "#79bfd6", roughness: 0.3 }), body);
  const tiny = new THREE.Group(); body.add(tiny);
  ball(0.1, pbr({ color: "#ffe3b8", emissive: "#a86a1c", emissiveIntensity: 0.5, roughness: 0.3 }), tiny, null, 24); const halo = ball(0.15, glass("#fff1d6"), tiny, null, 24); halo.renderOrder = 6;
  // a few weeks of settling in: the lining closes round the embryo
  const nest = new THREE.Group(); nest.position.set(0.28, 0.45, -0.2); body.add(nest);
  const pad = mesh(new THREE.TorusGeometry(0.19, 0.1, 20, 48), grained(pbr({ color: "#c8615a", roughness: 0.5 }), 14, 0.02), nest);
  const mother = ball(0.15, grained(pbr({ color: "#f0c39c", emissive: "#8a4a18", emissiveIntensity: 0.35, roughness: 0.4 }), 26, 0.02), nest, v(0, 0, 0.06));

  // ---- the laboratory
  const yolk = grained(pbr({ color: "#bf7145", roughness: 0.5, clearcoat: 0.35, sheen: 0.6, sheenColor: new THREE.Color("#ffc08a"), emissive: "#7a2c0c", emissiveIntensity: 0.35 }), 7, 0.02);
  const egg = ball(1.25, yolk, lab, null, 64), shells = [1.62, 1.36].map((r, i) => { const m = ball(r, glass(i ? "#9fd0dc" : "#c4e9f2"), lab, null, 64); m.renderOrder = 5 + i; return m; });
  const spare = ball(0.2, yolk, lab, v(0.55, 1.28, 0.25), 24);
  const pale = pbr({ color: "#ffd9b0", roughness: 0.3, transparent: true, opacity: 0.6, emissive: "#8a4a22", emissiveIntensity: 0.25 });
  const pair = [v(-0.27, 0.05, 1.2), v(0.29, -0.06, 1.2)].map((p) => { const m = ball(0.27, pale, lab, p, 32); m.scale.z = 0.35; return m; });
  const cells4 = [[-1, -1, -1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]].map((p) => ball(0.76, yolk, lab, v(...p).multiplyScalar(0.44), 48));
  const cells8 = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]].map((p, i) => ball(0.6, yolk, lab, v(...p).multiplyScalar(0.46).applyAxisAngle(v(0, 1, 0), i > 3 ? 0.35 : -0.1).applyAxisAngle(v(1, 0, 0), 0.3), 48));
  const skin = mesh(hollowBall(), pbr({ color: "#d98a5c", roughness: 0.25, clearcoat: 0.9, transparent: true, opacity: 0.42, depthWrite: false }), lab); skin.renderOrder = 4;
  const back = mesh(skin.geometry, pbr({ color: "#b0623c", roughness: 0.5, side: THREE.BackSide }), lab);
  const inner = [...packed(13, 0.3, 0.42), { at: v(0, 0), r: 0.34 }].map(({ at, r }) => ball(r, yolk, lab, at.clone().multiply(v(0.8, 1, 0.8)).add(v(-0.82, -0.25, 0.15)), 28));
  const day5 = [skin, back, ...inner];
  // helper cells that still cling to the egg
  const corona = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 14, 10), pbr({ color: "#cf8d74", roughness: 0.5 }), 90); lab.add(corona);
  const set = new THREE.Matrix4(); packed(90, 0, 1).forEach(({ at }, i) => { const k = 1.72 + 0.16 * Math.abs(Math.sin(i * 12.9)), s = at.z > 0.62 ? 0 : 0.7 + 0.5 * Math.abs(Math.sin(i * 7.3)); corona.setMatrixAt(i, set.makeScale(s, s, s).setPosition(at.x * k, at.y * k, at.z * k)); });

  // sperm: a flat oval head, a short neck and a beating tail. They share three tails, each at a different beat
  const white = pbr({ color: "#eaf6fb", roughness: 0.3, emissive: "#31535f", emissiveIntensity: 0.25 }), LONG = 30, SIX = 6;
  const tails = [0, 1, 2].map(() => new THREE.TubeGeometry(new THREE.LineCurve3(v(0, 0), v(-1.3, 0)), LONG, 0.02, SIX));
  const beat = (t) => tails.forEach((g, k) => { const p = g.attributes.position; for (let i = 0; i <= LONG; i += 1) { const u = i / LONG, y = Math.sin(u * 9 - t * 13 - k * 2.1) * 0.13 * u ** 0.8, z = Math.cos(u * 9 - t * 13 - k * 2.1) * 0.04 * u, r = 0.026 * (1 - 0.75 * u); for (let j = 0; j <= SIX; j += 1) { const a = (j / SIX) * Math.PI * 2; p.setXYZ(i * (SIX + 1) + j, -0.1 - u * 1.3, y + Math.cos(a) * r, z + Math.sin(a) * r); } } p.needsUpdate = true; });
  const headShape = new THREE.SphereGeometry(0.125, 24, 16), sperm = Array.from({ length: 12 }, (_, i) => {
    const g = new THREE.Group(); lab.add(g); mesh(headShape, white, g).scale.set(1.35, 0.9, 0.5); mesh(tails[i % 3], white, g).frustumCulled = false;
    return { g, angle: (i / 12) * Math.PI * 2 + 0.3 + (i % 2) * 0.16, z: 0.25 + 0.5 * Math.sin(i * 2.7), slow: 0.8 + 0.4 * Math.abs(Math.sin(i * 5.1)) };
  });
  const clear = glass("#bfe6f0"); clear.side = THREE.DoubleSide; clear.forceSinglePass = true;
  const holder = pipette(6, 0.62, 0.5, clear), injector = pipette(6, 0.3, 0.07, clear); lab.add(holder, injector); holder.rotation.y = Math.PI; holder.position.set(-1.5, 0, 0);
  for (const g of [holder, injector]) g.children[0].renderOrder = 7;
  const one = new THREE.Group(); lab.add(one); mesh(headShape, white, one).scale.set(0.62, 0.4, 0.3); const thread = mesh(tails[0], white, one); thread.scale.set(0.5, 0.22, 0.3); thread.frustumCulled = false;

  const look = () => {
    const [at, near] = VIEWS[step], far = near * (host.clientWidth < host.clientHeight * 1.4 ? 1.13 : 1), duration = still() ? 0 : 1.3, o = { duration, ease: "power3.inOut", overwrite: true };
    gsap.to(controls.target, { x: at.x, y: at.y, z: 0, ...o }); gsap.to(camera.position, { x: at.x, y: at.y + 0.25, z: far, ...o });
  };
  const spot = (x, y, z = 0) => v(x, y, z).multiplyScalar(CM), tag = (text, side, at, hot) => ({ text, side, at, hot }), inLab = (at) => at.clone().applyMatrix4(lab.matrixWorld);
  const tags = labels(host, camera, () => {
    if (!ready) return [];
    if (step === 2) return part ? [tag("Holder", -1, v(-2.1, 0.5, 0.2)), tag("Egg", -1, v(-0.5, -0.8, 1)), tag("Needle", 1, v(injector.position.x + 1, 0.06, 0.1)), tag("Sperm", 1, one.position.clone(), true)]
      : [tag("Clear shell", -1, v(-1.1, 1.15, 0.3)), tag("Egg", -1, v(-0.6, -0.3, 1)), tag("Sperm", 1, inLab(sperm[1].g.position))];
    if (step === 3) return [[tag("From the egg", -1, inLab(pair[0].position)), tag("From the sperm", 1, inLab(pair[1].position))], [tag("4 cells", 1, inLab(cells4[1].position))], [tag("8 cells", 1, inLab(cells8[7].position))], [tag("Grows into baby", -1, inLab(v(-0.85, -0.25, 0.5))), tag("Helps form placenta", 1, inLab(v(1.1, 0.85, 0.2)))]][part];
    if (step === 5) return [tag("Embryo", 1, spot(0.28, 0.45, 0), true), tag("Lining of womb", -1, spot(-0.55, 0.3, -0.2))];
    const list = [tag("Womb", -1, spot(-0.8, -1.9, 0.05)), tag("Tube", -1, spot(-4.3, 2.6, 0.3)), tag("Ovary", 1, spot(4.7, -0.72, 0.3))];
    if (step === 0) list.push(tag("Egg sacs", 1, spot(4.75, 0.75, 0.8), true));
    if (step === 1) list.push(tag("Needle", 1, line.clone().multiplyScalar(shaft.scale.y * 0.5).add(TIP).multiplyScalar(CM), true), tag("Scan probe", -1, spot(0.2, -6.3, 0.9)));
    if (step === 4) return [list[0], tag("Neck of womb", -1, spot(-0.7, -3.4, 0.05)), tag("Soft tube", 1, spot(0.1, -5.7, 0.2)), ...(tiny.visible ? [tag("Embryo", 1, tiny.position.clone().multiplyScalar(CM), true)] : [])];
    return list;
  });

  return {
    set([s, p]) { if (s !== step || began === null) look.next = true; step = s; part = p; began = null; if (look.next) { look.next = false; look(); } },
    frame(t) {
      began ??= t; since = still() ? 30 : t - began;
      const cells = step === 2 || step === 3, time = still() ? 0 : t;
      body.visible = !cells; lab.visible = cells;
      if (!cells) {
        // the sacs grow over a few seconds, then are emptied one after the other
        const full = step === 0 ? ease((still() ? 9 : since) / 5) : step === 1 ? 1 : 0, turnTime = 1.7, run = still() ? 0.5 * turnTime : Math.max(0, since - 1.2) % (SACS.length * turnTime + 2.5), at = run / turnTime;
        swell.forEach((o) => o.scale.setScalar(1 + 0.2 * full));
        for (const { g, egg: e, n, right } of sacs) {
          g.visible = step < 2;
          const empty = step === 1 && right ? ease((at - n - 0.35) / 0.5) : 0, size = lerp(0.24, 0.9 + 0.1 * Math.sin(n * 4), ease(full * 1.25 - (n % 3) * 0.1));
          g.scale.setScalar(Math.max(0.01, size * (1 - 0.72 * empty))); e.visible = empty < 0.35 && full > 0.25;
        }
        probe.visible = needle.visible = step === 1; taken.visible = false;
        if (step === 1) {
          const n = Math.min(SACS.length - 1, Math.floor(at)), k = at - n, before = SACS[Math.max(0, n - 1)], s = still() ? 1 : ease(Math.min(1, k / 0.3));
          target.lerpVectors(before.at, SACS[n].at, s).multiplyScalar(1.2).add(OVARY); line.subVectors(target, TIP);
          const reach = line.length() * (still() ? 1 : ease(since / 1.2)) * (1 - 0.13 * Math.sin(Math.PI * clamp(k / 0.3)) * (n > 0 ? 1 : 0));
          line.normalize(); needle.quaternion.setFromUnitVectors(up, line);
          shaft.scale.y = Math.max(0.01, reach - 0.15); shaft.position.y = (reach - 0.15) / 2; point.position.y = Math.max(0, reach - 0.1);
          probe.quaternion.setFromUnitVectors(up, v(0.42, 0.9).normalize());
          const go = clamp((k - 0.5) / 0.45); taken.visible = at < SACS.length && go > 0 && go < 1; taken.position.copy(target).lerp(TIP, go).add(v(0, 0, 0.07));
        }
        // the tube goes in, leaves the embryo and comes out
        const run4 = since % 11, inn = still() ? 1 : ease(run4 / 3.2) * (1 - ease((run4 - 5.2) / 2));
        soft.visible = sheath.visible = step === 4; soft.position.y = (inn - 1) * 6.4; sheath.position.y = (inn - 1) * 3.2;
        tiny.visible = step === 4 && (still() || run4 > 3.6); const rest = still() ? 1 : ease((run4 - 3.6) / 2.4);
        tiny.position.set(lerp(0.1, 0.28, rest), lerp(0.5, 0.72, Math.sin(rest * 1.9) / Math.sin(1.57)), 0.02);
        nest.visible = step === 5; const settle = still() ? 1 : ease(since / 4);
        pad.scale.set(lerp(1.5, 1, settle), lerp(1.5, 1, settle), lerp(0.2, 1.15, settle)); mother.scale.setScalar(0.85 + 0.25 * settle + (still() ? 0 : 0.02 * Math.sin(t * 2.5))); mother.position.z = lerp(0.22, 0.05, settle);
      } else {
        const dish = step === 2 && part === 0, icsi = step === 2 && part === 1, day = step === 3 ? DAYS[part] : 0;
        egg.visible = day < 2; shells.forEach((m) => { m.visible = true; m.scale.setScalar(day === 5 ? 1.03 : 1); }); shells[1].visible = day < 5;
        spare.visible = day < 5; corona.visible = dish; pair.forEach((m) => { m.visible = day === 1; });
        cells4.forEach((m) => { m.visible = day === 2; }); cells8.forEach((m) => { m.visible = day === 3; }); day5.forEach((m) => { m.visible = day === 5; });
        holder.visible = injector.visible = one.visible = icsi;
        if (step === 2) beat(time);
        const swim = still() ? 2.9 : since % 9;
        sperm.forEach(({ g, angle, z, slow }, i) => {
          g.visible = dish && !(i === 0 && swim > 4.2);
          const far = i === 0 ? 4.4 - ease(swim / 4.2) * 3.3 : Math.max(1.86, 4.6 - swim * slow) + 0.05 * Math.sin(time * 5 + i);
          g.position.set(Math.cos(angle) * far, Math.sin(angle) * far, z * clamp(far / 3) + 0.35); g.rotation.z = angle + Math.PI + Math.sin(time * 6 + i) * 0.1; // head towards the egg
        });
        if (icsi) {
          const k = still() ? 1 : ease(since % 9 / 2.6) * (1 - ease((since % 9 - 5) / 1.6)), leave = still() ? 0 : ease((since % 9 - 3.2) / 1.2);
          injector.position.set(lerp(2.4, 0.28, k), 0, 0.02); one.position.set(since % 9 < 3.2 || still() ? injector.position.x + 0.42 : lerp(0.7, 0.05, leave), 0, 1.3 * (leave > 0 ? 1 : k) * 0.98); injector.position.z = 1.3 * k; one.rotation.z = Math.PI;
        }
        egg.scale.setScalar(dish && swim > 4.2 ? 1 + 0.03 * Math.sin(Math.min(1, (swim - 4.2) * 2) * Math.PI) : 1);
        lab.rotation.y = still() || icsi ? 0 : Math.sin(t * 0.35) * 0.22;
        lab.updateMatrixWorld();
      }
      tags.update();
    },
    stop() { gone = true; gsap.killTweensOf([camera.position, controls.target]); picture.dispose(); tags.remove(); },
  };
}

export default function Ivf3D({ start = 0 }) {
  const [step, setStep] = useState(start), [part, setPart] = useState(0), [lost, setLost] = useState(false), more = IVF_MORE[step];
  const { host, failed } = useStage(build, useMemo(() => [step, part], [step, part]), { distance: 11.3, prepare: true });
  useEffect(() => { const el = host.current, on = () => setLost(true); el?.addEventListener("lost", on); return () => el?.removeEventListener("lost", on); }, [host]);
  return (
    <div>
      {(failed || lost) && <p>The 3D picture cannot be shown on this device.</p>}
      <div className="ex-stage" hidden={failed || lost} ref={host} role="img" aria-label={`3D picture: ${IVF[step][0]}${more ? `, ${more[part][0]}` : ""}`} />
      <div className="ex-chips" role="group" aria-label="Steps">{IVF.map(([title], i) => <button type="button" key={title} aria-pressed={i === step} onClick={() => { setStep(i); setPart(0); }}>{i + 1}. {title}</button>)}</div>
      {more && <div className="ex-chips" role="group" aria-label={IVF[step][0]}>{more.map(([title], i) => <button type="button" key={title} aria-pressed={i === part} onClick={() => setPart(i)}>{title}</button>)}</div>}
      <div aria-live="polite" className="ex-text"><strong>{IVF[step][0]}</strong><p>{IVF[step][1]}</p>{more && <p><strong>{more[part][0]}:</strong> {more[part][1]}</p>}</div>
      <p className="ex-note">A picture to explain, drawn from average sizes, not this patient's scan. Eggs, sperm and embryos are shown much larger than life. The exact plan differs from person to person. Drag to turn it.</p>
    </div>
  );
}
