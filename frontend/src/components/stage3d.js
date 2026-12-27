// The stage the eye and pregnancy pictures stand on: renderer, studio light, turning by hand, resize, clean-up.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export const pbr = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });

// build(world) returns { frame(seconds), set(value) }. set is called again whenever value changes.
export function useStage(build, value, { distance = 14, turn = 0.8 } = {}) {
  const host = useRef(null), scene = useRef(null), now = useRef(value), [failed, setFailed] = useState(false);
  now.current = value;
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight("#fff3e2", 1.5); sun.position.set(3, 5, 8); world.add(sun);
    camera.position.set(0, 0.6, distance);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true;
    controls.minAzimuthAngle = -turn; controls.maxAzimuthAngle = turn; controls.minPolarAngle = 0.9; controls.maxPolarAngle = 2.2;
    scene.current = build(world);
    scene.current.set(now.current);
    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 1.2); camera.updateProjectionMatrix(); });
    size.observe(el);
    renderer.setAnimationLoop((ms) => { scene.current?.frame(ms / 1000); controls.update(); renderer.render(world, camera); });
    return () => {
      renderer.setAnimationLoop(null); size.disconnect(); controls.dispose(); scene.current?.stop?.(); scene.current = null;
      world.traverse((o) => { gsap.killTweensOf([o.position, o.scale, o.rotation, o.material]); o.geometry?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scene.current?.set(value); }, [value]);
  return { host, failed };
}
