// A piece of artery, enlarged and cut lengthways: fatty build-up, a clot or a stent, and the blood in it.
import * as THREE from "three";
import { pbr } from "./stage3d";

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const WALL = 0.82;
const LONG = 3.7, ROOM = 0.58; // the enlarged piece of artery: length, outside, inside
const bulge = (y, much) => much * 0.43 * Math.exp(-((y / 0.62) ** 2));
export const halfTube = (profile, material, segments = 48) => new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, Math.PI / 2, Math.PI), material);
export const cellShape = () => new THREE.SphereGeometry(0.085, 14, 10).scale(1, 0.42, 1); // a red blood cell

// set({ plaque, clot, stent }), each 0 to 1. flow() moves the blood on by one frame.
export function enlargedArtery() {
  const group = new THREE.Group(); group.rotation.z = Math.PI / 2 - 0.12;
  const wallMat = pbr({ color: "#b4474a", side: THREE.DoubleSide }), fatMat = pbr({ color: "#e6c36a", roughness: 0.6, side: THREE.DoubleSide });
  const edge = LONG / 2, now = { plaque: 0, clot: 0, stent: 0 };
  group.add(halfTube([[ROOM, -edge], [WALL, -edge], [WALL, edge], [ROOM, edge], [ROOM, -edge]], wallMat));
  for (const z of [-1, 1]) { const face = new THREE.Mesh(new THREE.PlaneGeometry(WALL - ROOM, LONG), pbr({ color: "#dc8f85", side: THREE.DoubleSide })); face.position.set((z * (WALL + ROOM)) / 2, 0, 0.001); group.add(face); }
  const plaque = new THREE.Mesh(new THREE.BufferGeometry(), fatMat), plaqueFace = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), fatMat); group.add(m); return m; }); group.add(plaque);
  const clot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 3), pbr({ color: "#4a0a10", roughness: 0.5 })); clot.position.set(0, 0.15, 0); group.add(clot);
  const stent = new THREE.Group(), steel = pbr({ color: "#d5dde5", metalness: 1, roughness: 0.25 }); group.add(stent);
  for (let i = 0; i < 9; i++) { // rings of zigzag wire
    const wire = Array.from({ length: 97 }, (_, j) => { const a = (j / 96) * Math.PI * 2; return v(Math.cos(a), (i - 4) * 0.2 + 0.09 * Math.asin(Math.sin(a * 8)) / 1.57, Math.sin(a)); });
    stent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire, true), 192, 0.022, 6, true), steel));
  }
  let drawn = -1, travelled = 0;
  const shapePlaque = (much) => {
    if (Math.abs(much - drawn) < 0.004) return; drawn = much;
    const ys = Array.from({ length: 41 }, (_, i) => -1.7 + i * 0.085), inner = (y) => ROOM - bulge(y, much) - 0.002;
    plaque.geometry.dispose(); plaque.geometry = new THREE.LatheGeometry(ys.map((y) => new THREE.Vector2(inner(y), y)), 48, Math.PI / 2, Math.PI);
    [-1, 1].forEach((s, n) => {
      const shape = new THREE.Shape(); ys.forEach((y, i) => shape[i ? "lineTo" : "moveTo"](s * inner(y), y)); shape.lineTo(s * ROOM, 1.7); shape.lineTo(s * ROOM, -1.7);
      plaqueFace[n].geometry.dispose(); plaqueFace[n].geometry = new THREE.ShapeGeometry(shape); plaqueFace[n].position.z = 0.003;
    });
  };
  const cells = new THREE.InstancedMesh(cellShape(), pbr({ color: "#d1232a", roughness: 0.35 }), 64), spot = new THREE.Object3D(); cells.frustumCulled = false; group.add(cells);
  const seat = Array.from({ length: 64 }, (_, i) => ({ y: ((i * 0.618) % 1), r: Math.sqrt((i * 0.377) % 1), a: Math.PI + ((i * 0.733) % 1) * Math.PI, turn: i }));
  return {
    group,
    set({ plaque: fat, clot: block, stent: mesh = 0 }) {
      Object.assign(now, { plaque: fat, clot: block, stent: mesh }); shapePlaque(fat);
      clot.visible = block > 0.02; clot.scale.set(0.95 * block + 0.001, 1.9 * block + 0.001, 0.8 * block + 0.001);
      stent.visible = mesh > 0.02; const r = 0.15 + (ROOM - bulge(0, fat) - 0.17) * mesh; stent.scale.set(r, 1, r);
    },
    flow(t, dt, speed, calm) {
      const stuck = now.clot > 0.3; // nothing passes the clot
      if (!calm) travelled += dt * (1 - now.clot) * speed;
      seat.forEach((s, i) => {
        const y = stuck ? edge - 0.1 - s.y * (edge - 0.85) : edge - ((s.y + travelled) % 1) * LONG, r = s.r * Math.max(0.03, ROOM - bulge(y, now.plaque) - 0.09);
        spot.position.set(Math.cos(s.a) * r, y, Math.sin(s.a) * r * 0.9); spot.rotation.set(s.turn, s.turn * 2 + (calm || stuck ? 0 : t), 0); spot.scale.setScalar(0.95); spot.updateMatrix(); cells.setMatrixAt(i, spot.matrix);
      });
      cells.instanceMatrix.needsUpdate = true;
    },
  };
}
