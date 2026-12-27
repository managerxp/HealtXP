// Moving 3D cut-away pictures that show a patient how a treatment is done. The teeth, gums, bone and implant are our own
// Blender models (blender/make_models.py); if that file cannot load, simpler shapes drawn in code are used.
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelsUrl from "../assets/models/dental.glb?url";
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
  "Root canal": [[0, 0, 11], [0, 0.6, 8.5], [0, -0.3, 9], [0, -0.6, 8.5], [0, -0.7, 8.5], [0, 0.6, 8.5], [0, 0.2, 11]],
  "Implant": [[0, -0.5, 13], [0, 0, 10], [0, -0.6, 9], [0, -0.5, 9], [0, -1.2, 8], [0, 0, 8.5], [0, -0.2, 11]],
  "Filling": [[0, 0, 11], [-0.2, 0.9, 7.5], [-0.2, 0.9, 7.5], [-0.2, 1.1, 8], [0, 0.3, 10]],
  "Crown": [[0, 0, 11], [0, 0.7, 8.5], [0, 0.6, 9], [0, 0.3, 11]],
  "Extraction": [[0, -0.3, 12], [0, 0, 10], [0, 0.6, 12], [0, -0.8, 9]],
};

const SECONDS = 4.2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const inOut = gsap.parseEase("power2.inOut"), land = gsap.parseEase("back.out(1.3)");
const smooth = (v) => inOut(clamp(v));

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

function build(world, kind, models) {
  const std = (o) => new THREE.MeshPhysicalMaterial(o);
  // a Blender model carries its own colours; "settings" is only how shiny and wet it is
  const model = (name, settings, fallback) => {
    if (!models[name]) return fallback();
    const m = new THREE.Mesh(models[name].clone(), std({ vertexColors: true, ...settings }));
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const ENAMEL_LOOK = { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, ior: 1.63, transparent: true };
  const GUM_LOOK = { roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color("#ffb3b8") };
  const boneGrain = grain("#e7d3ae", ["#b98f62", "#c9a477", "#f3e6c8"], 6, 620);
  const bone = std({ map: boneGrain, bumpMap: boneGrain, bumpScale: 2.5, roughness: 0.82 });
  const gumMat = std({ map: grain("#d4717a", ["#c25e69", "#e28a8f"], 2, 900), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color("#ffb3b8") });
  const enamel = () => std({ map: grain("#f4efe2", ["#ece4d0", "#fbf8ef"], 3, 500), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, ior: 1.63, transparent: true });
  const dentin = std({ map: grain("#e6cd98", ["#d9bb80", "#f0dcae"], 1.6, 1600), roughness: 0.55 });
  const pulp = std({ color: "#c2454d", roughness: 0.35, clearcoat: 0.6, emissive: "#7a0c14", emissiveIntensity: 0, transparent: true });
  const dark = std({ color: "#4a2a22", roughness: 0.9 });
  const metal = std({ color: "#b9c2cc", metalness: 1, roughness: 0.27 });
  const gold = std({ color: "#dcb96e", metalness: 1, roughness: 0.24 });
  const steel = std({ color: "#e4e9ee", metalness: 1, roughness: 0.15 });
  const g = () => { const x = new THREE.Group(); world.add(x); return x; };

  // the jaw bone under everything, and a healthy neighbour on each side
  world.add(model("bone", { roughness: 0.78 }, () => slice([[-4.1, -4.1], [4.1, -4.1], [4.1, -0.35], [2.6, -0.2, 1.3, -0.3], [0, -0.42, -1.3, -0.3], [-2.6, -0.2, -4.1, -0.35]], 0, 1.7, bone, 0.14)));
  const tooth = (x) => { const t = g(); t.position.x = x; t.add(model("enamel", ENAMEL_LOOK, () => slice(ENAMEL, 0.1, 1.0, enamel(), 0.14)), model("dentin", { roughness: 0.5 }, () => slice(DENTIN, 0.16, 0.9, dentin, 0.06)), slice(PULP, 0.2, 0.05, std({ color: "#c9737a", roughness: 0.45 }), 0.02)); return t; };
  const neighbour = (x) => { tooth(x).scale.set(0.92, 0.95, 1); };
  neighbour(-2.55); neighbour(2.55);
  const gumPiece = (name, points) => model(name, GUM_LOOK, () => slice(points, 0.3, 1.9, gumMat, 0.12));
  const gumSide = (s) => world.add(gumPiece(s < 0 ? "gumSideL" : "gumSideR", [[s * 1.45, -0.34], [s * 1.62, 0.16, s * 1.85, 0.04], [s * 2.55, -0.14, s * 3.25, 0.04], [s * 3.55, 0.2, s * 4.05, 0.02], [s * 4.05, -0.5], [s * 2.6, -0.38, s * 1.45, -0.55]]));

  const makeBur = () => {
    const bur = new THREE.Group();
    bur.add(turned([[0, -0.3], [0.17, -0.22], [0.22, 0], [0.13, 0.18], [0.06, 0.22], [0.06, 1.6], [0.2, 1.65], [0.2, 2.6], [0, 2.6]], steel, 24));
    for (let i = 0; i < 6; i++) { const blade = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 24, 2.2), metal); blade.rotation.set(0.9, (i * Math.PI) / 3, 0); blade.position.y = -0.08; bur.add(blade); }
    bur.position.z = 0.5; world.add(bur);
    return bur;
  };
  const gumAround = () => { for (const s of [-1, 1]) world.add(gumPiece(s < 0 ? "gumFullL" : "gumFullR", [[s * 0.9, -0.3], [s * 0.98, 0, s * 1.14, 0.04], [s * 1.3, 0.3, s * 1.46, 0.08], [s * 1.6, 0, s * 1.8, -0.1], [s * 2.55, -0.32, s * 3.3, -0.08], [s * 3.6, 0.18, s * 4.05, 0.04], [s * 4.05, -0.55], [s * 0.9, -0.55]])); };
  const crownCap = (color) => { const c = model("cap", { ...ENAMEL_LOOK, color }, () => slice(CAP, 0.55, 1.6, std({ color, roughness: 0.12, clearcoat: 1, transparent: true }), 0.14)); world.add(c); return c; };
  const DECAY = [[-0.72, 0.1], [-0.5, 0.45, -0.1, 0.12], [0.05, -0.2, -0.16, -0.4], [-0.45, -0.55, -0.6, -0.3], [-0.85, -0.1, -0.72, 0.1]];
  const decayMat = () => std({ color: "#3d2417", roughness: 0.95 });

  if (kind === "Filling") {
    gumAround();
    const t = tooth(0);
    const at = (mesh, y) => { mesh.position.y = y; t.add(mesh); return mesh; };
    const cavity = at(slice(DECAY, 0.18, 0.03, dark, 0.02), 1.05);
    const decay = at(slice(DECAY, 0.19, 0.03, decayMat(), 0.01), 1.05);
    const fillMat = std({ color: "#f1e9d2", roughness: 0.25, clearcoat: 1, emissive: "#2a7fff", emissiveIntensity: 0 });
    const layers = [[[-0.6, -0.5], [-0.1, -0.4], [-0.02, -0.15], [-0.72, -0.2]], [[-0.72, -0.2], [-0.02, -0.15], [0.02, 0.05], [-0.8, 0]], [[-0.8, 0], [0.02, 0.05], [-0.1, 0.18, -0.4, 0.32], [-0.65, 0.3, -0.8, 0]]].map((pts) => at(slice(pts, 0.2, 0.04, fillMat, 0.01), 1.05));
    const polished = at(slice(DECAY, 0.21, 0.03, std({ color: "#ded8c4", roughness: 0.12, clearcoat: 1 }), 0.01), 1.05);
    const bur = makeBur();
    const lamp = turned([[0, 0], [0.45, 1.5], [0.46, 1.6], [0, 1.6]], std({ color: "#4aa8ff", emissive: "#2a7fff", emissiveIntensity: 1.5, transparent: true, opacity: 0.35, depthWrite: false }), 32);
    const wand = turned([[0, 1.6], [0.5, 1.65], [0.3, 2.0], [0.24, 3.6], [0, 3.6]], steel, 32);
    const light = new THREE.Group(); light.add(lamp, wand); light.position.set(-0.45, 1.5, 0.5); world.add(light);
    return (p, t2) => {
      const k = (i) => smooth((p - i) / 0.75), live = (i) => p >= i && p < i + 1;
      decay.scale.setScalar(Math.max(0.001, 1 - k(1))); cavity.visible = p >= 1;
      bur.visible = live(1) || live(4);
      const work = clamp((p - Math.floor(p)) / 0.85);
      bur.position.set(-0.45 + Math.sin(t2 * 9) * (live(4) ? 0.28 : 0.1), 3.8 - Math.sin(Math.PI * work) * (live(4) ? 1.75 : 2.3), 0.5); bur.rotation.y = t2 * 30;
      layers.forEach((l, i) => { const on = smooth((p - 2 - i * 0.24) / 0.22); l.visible = p >= 2 && on > 0; l.scale.z = Math.max(0.001, on); });
      polished.visible = p >= 4.4;
      light.visible = live(3); light.position.y = 1.55 + (1 - smooth((p - 3) / 0.25)) * 2;
      fillMat.emissiveIntensity = live(3) ? 0.25 + 0.15 * Math.sin(t2 * 12) : 0;
    };
  }

  if (kind === "Crown") {
    gumAround();
    const t = tooth(0), outer = t.children[0];
    const crack = slice([[-0.55, 1.55], [-0.2, 0.9], [-0.45, 0.6], [-0.05, 0.15], [-0.35, 0.62], [-0.08, 0.92], [-0.4, 1.55]], 0.26, 0.02, decayMat(), 0.015); t.add(crack);
    const decay = slice(DECAY, 0.27, 0.03, decayMat(), 0.02); decay.position.y = 1.05; t.add(decay);
    const bur = makeBur();
    const temp = crownCap("#e9dcc0"), cap = crownCap("#f7f3e8");
    return (p, t2) => {
      const k = (i) => smooth((p - i) / 0.75), live = (i) => p >= i && p < i + 1;
      const trim = k(1);
      outer.material.opacity = 1 - trim; outer.visible = trim < 0.99; // the enamel is taken off, the inner tooth stays
      crack.visible = decay.visible = trim < 0.6;
      bur.visible = live(1);
      const a = clamp((p - 1) / 0.85) * Math.PI * 3;
      bur.position.set(-Math.cos(a) * 1.15, 1.2 + Math.abs(Math.sin(a)) * 0.6, 0.55); bur.rotation.y = t2 * 30;
      temp.visible = p >= 2 && p < 3.35; temp.position.y = (1 - land(clamp((p - 2) / 0.75))) * 3 + smooth((p - 3) / 0.35) * 3; temp.scale.set(0.96, 0.92, 1);
      cap.visible = p >= 3.3; cap.position.y = (1 - land(clamp((p - 3.3) / 0.6))) * 3.2;
    };
  }

  if (kind === "Extraction") {
    gumAround();
    const hollow = std({ color: "#5a2a26", roughness: 0.85, transparent: true });
    const socket = slice(DENTIN, 0.08, 0.02, hollow, 0.07); world.add(socket);
    const t = tooth(0);
    const decay = slice(DECAY, 0.27, 0.03, decayMat(), 0.02); decay.position.y = 1.05; decay.scale.set(1.5, 1.6, 1); t.add(decay);
    const rot = slice([[-0.5, 1.0], [0.1, 0.9, 0.2, 0.1], [-0.3, -0.6], [-0.6, 0.1, -0.5, 1.0]], 0.26, 0.02, decayMat(), 0.02); t.add(rot);
    return (p, t2) => {
      const live = (i) => p >= i && p < i + 1;
      const wobble = live(1) ? Math.sin(t2 * 10) * 0.09 * Math.sin(Math.PI * clamp((p - 1) / 0.9)) : 0;
      const out = smooth((p - 2) / 0.8), heal = smooth((p - 3) / 0.85);
      t.rotation.z = wobble + out * 0.18; t.position.y = smooth((p - 1) / 0.9) * 0.25 + out * 4.4; t.visible = p < 3;
      socket.visible = heal < 0.99; hollow.opacity = 1 - heal;
    };
  }

  if (kind === "Root canal") {
    gumAround();
    const t = tooth(0);
    t.children[2].material = pulp;
    const empty = slice(PULP, 0.19, 0.05, dark, 0.02); t.add(empty);
    const at = (mesh, y) => { mesh.position.y = y; t.add(mesh); return mesh; };
    const hole = at(slice([[-0.27, -0.95], [0.27, -0.95], [0.4, 0], [-0.4, 0]], 0.23, 0.04, dark, 0.02), 1.26);
    const decay = at(slice([[-0.72, 0.1], [-0.5, 0.45, -0.1, 0.12], [0.05, -0.2, -0.16, -0.55], [-0.3, -0.95, -0.42, -0.5], [-0.8, -0.35, -0.72, 0.1]], 0.25, 0.03, std({ color: "#3d2417", roughness: 0.95 }), 0.02), 1.12);
    const fills = [-1, 1].map((s) => at(slice(canal(s), 0.25, 0.04, std({ color: "#ec8a5a", roughness: 0.4, clearcoat: 0.5 }), 0.012), -2.72));
    const water = std({ color: "#4fb6e8", roughness: 0.05, transmission: 0.3, transparent: true, clearcoat: 1 });
    const wash = at(slice(PULP, 0.27, 0.03, water, 0.02), 0);
    const bubbles = Array.from({ length: 22 }, (_, i) => at(new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.012, 12, 12), water), 0));
    const seal = at(slice([[-0.3, -0.12], [0, -0.34], [0.3, -0.12], [0.41, 0], [0.42, 0.55], [0.27, 0.6], [0.4, 1.36], [0, 1.26], [-0.4, 1.36], [-0.27, 0.6], [-0.42, 0.55], [-0.41, 0]], 0.27, 0.05, std({ color: "#dfe7ee", roughness: 0.2, clearcoat: 1 }), 0.02), 0);
    const bur = makeBur();
    const files = [-1, 1].map((s) => {
      const file = new THREE.Group();
      file.add(turned([[0, -3.3], [0.022, -2.9], [0.055, 0], [0.055, 0.5], [0, 0.5]], steel, 12));
      for (let i = 0; i < 26; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 + i * 0.0014, 0.012, 6, 16), metal); r.rotation.x = Math.PI / 2 + 0.25; r.position.y = -3.15 + i * 0.1; file.add(r); }
      const grip = turned([[0, 0.45], [0.16, 0.55], [0.11, 0.75], [0.17, 0.95], [0.1, 1.15], [0, 1.2]], std({ color: s < 0 ? "#f2c230" : "#d9493f", roughness: 0.35, clearcoat: 1 }), 24);
      file.add(grip); file.rotation.z = s * 0.11; file.position.z = 0.42; world.add(file);
      return { file, s };
    });
    const cap = crownCap("#ffffff");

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
    const piece = gumPiece(s < 0 ? "flapL" : "flapR", [[0, 0.06], [-s * 0.6, 0.24, -s * 1.43, 0.14], [-s * 1.43, -0.14], [-s * 0.7, -0.08, 0, -0.14]]);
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
  const implant = model("implant", { metalness: 1, roughness: 0.3 }, () => turned(thread, metal)); implant.position.z = 0.2; world.add(implant);
  const cover = turned([[0, 0], [0.3, 0], [0.27, 0.12], [0, 0.17]], gold); cover.position.z = 0.2; world.add(cover);
  const glow = std({ color: "#34d399", emissive: "#10b981", emissiveIntensity: 0.8, transparent: true, depthWrite: false });
  const halo = turned(thread.map(([r, y]) => [r ? r + 0.14 : 0, y - (r ? 0 : 0.1)]), glow, 48); halo.position.z = 0.2; world.add(halo);
  const abutment = turned([[0, 0], [0.3, 0], [0.36, 0.28], [0.27, 0.42], [0.22, 1.05], [0.16, 1.12], [0, 1.12]], gold); abutment.position.z = 0.2; world.add(abutment);
  const cap = crownCap("#ffffff"); cap.scale.set(0.95, 0.9, 1); cap.position.z = 0.07;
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
    controls.target.set(0, -0.55, 0); controls.enablePan = false; controls.enableDamping = true; controls.minDistance = 6; controls.maxDistance = 20;
    controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1; controls.minPolarAngle = 0.7; controls.maxPolarAngle = 2.1; // the cut face is the front
    // the Blender models arrive a moment later; if they cannot be read the drawing still works with simple shapes
    let show = null, gone = false;
    const start = (models) => { if (!gone) show = build(world, kind, models); };
    new GLTFLoader().load(modelsUrl, (file) => { const models = {}; file.scene.traverse((o) => { if (o.isMesh) models[o.name] = o.geometry; }); start(models); }, undefined, () => start({}));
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
    const part = (text, side, x, y) => ({ text, side, at: new THREE.Vector3(x, y, 0.4) });
    const names = () => (kind === "Implant"
      ? [part("Jaw bone", -1, -1.3, -3.2), part("Gum", -1, -2.2, -0.2), ...(clock.current.p >= 3 ? [part("Implant", 1, 0.25, -1.4)] : []), ...(clock.current.p >= 6 ? [part("Crown", 1, 0.5, 1.2)] : [])]
      : [part("Enamel", -1, -3.35, 1.1), part("Dentine", -1, -3.1, 0.3), part("Gum", -1, -3.6, -0.15), part("Nerve", 1, 2.55, 0.25), part("Root", 1, 3, -2), part("Jaw bone", 1, 3.6, -2.9)]);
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
      <div style={{ fontSize: 12, opacity: 0.65, marginTop: 6 }}>A drawing to explain the treatment, not this patient's scan. Drag to turn it.</div>
    </div>
  );
}
