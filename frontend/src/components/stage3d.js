// The stage most 3D pictures stand on: renderer, studio light, turning by hand, resize, clean-up.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

gsap.ticker.lagSmoothing(0); // on a slow screen movements skip ahead instead of crawling

export const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export const pbr = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });

// a glass shape: clear where you look straight through it, bright at the edges
export const glass = (colour = "#7fd6e8") => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { colour: { value: new THREE.Color(colour) } },
  vertexShader: "varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); e = -p.xyz; gl_Position = projectionMatrix * p; }",
  fragmentShader: "uniform vec3 colour; varying vec3 n, e; void main(){ float edge = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(colour, 0.04 + edge * 0.55); }",
});

// prepare: get every surface ready in the background before the first picture, so the page does not freeze meanwhile.
// build(world, camera, controls, host) returns { frame(seconds), set(value) }. set is called again whenever value changes.
export function useStage(build, value, { distance = 14, turn = 0.8, prepare = false } = {}) {
  const host = useRef(null), scene = useRef(null), now = useRef(value), [failed, setFailed] = useState(false);
  now.current = value;
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight("#fff3e2", 1.5); sun.position.set(3, 5, 8); world.add(sun);
    camera.position.set(0, 0.6, distance);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true;
    controls.minAzimuthAngle = -turn; controls.maxAzimuthAngle = turn; controls.minPolarAngle = 0.9; controls.maxPolarAngle = 2.2;
    scene.current = build(world, camera, controls, el);
    scene.current.set(now.current);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.2); camera.updateProjectionMatrix(); });
    size.observe(el);
    let over = false;
    const go = () => { if (!over) renderer.setAnimationLoop((ms) => { controls.update(); scene.current?.frame(ms / 1000); renderer.render(world, camera); }); };
    if (prepare) renderer.compileAsync(world, camera).then(go, go); else go();
    return () => {
      over = true; renderer.setAnimationLoop(null); size.disconnect(); controls.dispose(); scene.current?.stop?.(); scene.current = null;
      world.traverse((o) => { gsap.killTweensOf([o.position, o.scale, o.rotation, o.material]); o.geometry?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scene.current?.set(value); }, [value]);
  return { host, failed };
}

// fine surface detail, worked out in the shader so the model file stays small
export function grained(material, size, depth) {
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
