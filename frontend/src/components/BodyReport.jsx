// The patient's full body report: a see-through 3D body (blender/make_real_body.py) that lights up the parts linked to
// results outside the usual range, opens one on a tap, and explains every value in plain words.
import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import femaleUrl from "../assets/models/body-female.glb?url";
import maleUrl from "../assets/models/body-male.glb?url";
import { bodyReport, outside, STATUS } from "../utils/bodyReport";
import { glass } from "./stage3d";
import { labels } from "./labels3d";
gsap.ticker.lagSmoothing(0);
import "./BodyReport.css";

const NAMES = { heart: ["Heart", 1], lungR: ["Lungs", -1], liver: ["Liver", -1], stomach: ["Stomach", 1], pancreas: ["Pancreas", 1], kidneyL: ["Kidneys", 1], gut: ["Bowel", -1], bladder: ["Bladder", -1], thyroid: ["Thyroid", 1], prostate: ["Prostate", 1], vessels: ["Blood vessels", -1] };
const COLOURS = { bones: "#e8e2d0", veins: "#3b63b8", colon: "#c58a72", gallbladder: "#4f8a4a", spleen: "#7d3550", heart: "#b23a34", vessels: "#c8322c", lungL: "#e59aa4", lungR: "#e59aa4", windpipe: "#c9d6dc", liver: "#8e3b2e", stomach: "#d98880",
  pancreas: "#e0b15e", kidneyL: "#a8453a", kidneyR: "#a8453a", gut: "#d99a86", bladder: "#d8c27a", thyroid: "#b5524a", prostate: "#b9776a", brain: "#d9a0a8" };

function Body3D({ male, flagged, chosen, onPick }) {
  const host = useRef(null), scene = useRef(null), pick = useRef(onPick), [failed, setFailed] = useState(false), [ready, setReady] = useState(false);
  const marks = useRef({ flagged, chosen });
  pick.current = onPick; marks.current = { flagged, chosen };
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", "3D body showing which parts your results are linked to");
    const world = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    world.environment = env.texture; world.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight("#fff3e2", 1.6); sun.position.set(4, 6, 8); world.add(sun);
    camera.position.set(0, 0.2, 21);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.minPolarAngle = 1; controls.maxPolarAngle = 2.1;
    controls.addEventListener("start", () => gsap.killTweensOf([camera.position, controls.target]));
    const organs = {};
    let gone = false;
    setReady(false); // a model for the other sex is loading
    new GLTFLoader().load(male ? maleUrl : femaleUrl, (file) => {
      if (gone) return;
      const meshes = [];
      file.scene.traverse((o) => o.isMesh && meshes.push(o));
      for (const o of meshes) {
        const skin = o.name === "body";
        const m = new THREE.Mesh(o.geometry, skin ? glass() : new THREE.MeshPhysicalMaterial({ color: COLOURS[o.name] || "#c98", roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, transparent: true }));
        m.name = o.name; m.renderOrder = skin ? 3 : o.name === "bones" ? 1 : 0;
        if (o.name === "bones") { m.material.opacity = 0.3; m.material.depthWrite = false; }
        o.geometry.computeBoundingBox();
        if (skin) { // the whole-body view frames this outline
          const { min, max } = o.geometry.boundingBox;
          world.userData.whole = { y: (min.y + max.y) / 2, far: (max.y - min.y) * 1.98 };
        } else { // grow from its own middle, not from the middle of the body
          const c = o.geometry.boundingBox.getCenter(new THREE.Vector3()); o.geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c);
          if (o.name === "bones") world.userData.bones = m; else organs[o.name] = m;
        }
        world.add(m);
      }
      setReady(true);
    }, undefined, () => !gone && setFailed(true));

    const size = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h / 0.6); camera.updateProjectionMatrix(); });
    size.observe(el);
    // a tap (not a drag) on an organ opens it
    const ray = new THREE.Raycaster(); let down = null;
    const press = (e) => { down = [e.clientX, e.clientY]; };
    const release = (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, camera);
      const hits = ray.intersectObjects(Object.values(organs)).map((h) => h.object.name);
      if (hits.length) pick.current(hits);
    };
    renderer.domElement.addEventListener("pointerdown", press); renderer.domElement.addEventListener("pointerup", release);
    // names beside the body: everything for the whole body, only the opened part otherwise
    const tags = labels(el, camera, () => {
      const { flagged: hot, chosen: open } = marks.current;
      return Object.entries(NAMES).filter(([n]) => organs[n] && (!open || open.parts.includes(n)) && (n !== "vessels" || open || hot.has(n)))
        .map(([n, [text, side]]) => ({ text, side, at: organs[n].position, hot: open ? open.flagged > 0 : hot.has(n) }));
    });
    renderer.setAnimationLoop((now) => {
      const t = now / 1000;
      if (!still) {
        const beat = Math.max(0, Math.sin(t * 6.6)) ** 8 * 0.07, breath = Math.sin(t * 1.5) * 0.025;
        for (const [name, k] of [["heart", beat], ["lungL", breath], ["lungR", breath]]) {
          const m = organs[name];
          if (m) m.scale.setScalar(1 + k);
        }
      }
      controls.update();
      tags.update();
      renderer.render(world, camera);
    });
    scene.current = { camera, controls, organs, world };
    return () => {
      gone = true; scene.current = null; tags.remove(); renderer.setAnimationLoop(null); size.disconnect(); controls.dispose();
      gsap.killTweensOf([camera.position, controls.target]);
      world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      room.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, [male, still]);

  // light up what needs attention, open the chosen part and glide to it
  useEffect(() => {
    if (!ready || !scene.current?.world.userData.whole) return undefined;
    const { camera, controls, organs, world } = scene.current;
    if (world.userData.bones) gsap.to(world.userData.bones.material, { opacity: chosen ? 0.05 : 0.3, duration: still ? 0 : 1 });
    const duration = still ? 0 : 1.2, pulses = [], box = new THREE.Box3();
    for (const [name, m] of Object.entries(organs)) {
      const open = chosen?.parts.includes(name), hot = chosen ? open && chosen.flagged > 0 : flagged.has(name); // an opened part glows only for its own results
      gsap.to(m.material, { opacity: chosen ? (open ? 1 : 0.07) : 1, duration, overwrite: "auto" });
      m.material.depthWrite = !chosen || !!open;
      m.material.emissive.set(hot ? "#ff9d0a" : open ? "#14b8a6" : "#000000");
      gsap.killTweensOf(m.material, "emissiveIntensity");
      const tube = name === "vessels"; // thin tubes turn yellow under a strong glow, so theirs is faint
      m.material.emissiveIntensity = hot ? (tube ? 0.08 : 0.25) : open ? (tube ? 0.05 : 0.3) : 0;
      if (hot && !still) pulses.push(gsap.to(m.material, { emissiveIntensity: tube ? 0.28 : 0.7, duration: 0.9, yoyo: true, repeat: -1, ease: "sine.inOut" }));
      if (open && name === chosen.parts[0]) box.expandByObject(m);
      if (open && name === chosen.parts[1] && /^kidney/.test(name)) box.expandByObject(m);
    }
    const to = chosen && !box.isEmpty() ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, world.userData.whole.y, 0);
    const far = chosen && !box.isEmpty() ? Math.max(8, box.getSize(new THREE.Vector3()).length() * 3) : world.userData.whole.far;
    gsap.to(controls.target, { x: to.x, y: to.y, z: to.z, duration, ease: "power3.inOut", overwrite: true });
    gsap.to(camera.position, { x: to.x, y: to.y + 0.2, z: to.z + far, duration, ease: "power3.inOut", overwrite: true });
    return () => pulses.forEach((p) => p.kill());
  }, [ready, chosen, flagged, still]);

  if (failed) return <p className="br-note">The 3D picture cannot be shown on this device. Your results are listed below.</p>;
  return (
    <div className="br-stage" ref={host}>
      {!ready && <span className="br-loading">Loading the picture…</span>}
      <span className="br-key">{flagged.size ? "A glowing part has a value outside the usual range. " : ""}Tap a part, or drag to turn.</span>
    </div>
  );
}

// where the value sits against the usual range
function Range({ r }) {
  const v = parseFloat(String(r.value).replace(/^[<>]\s*/, "")), lo = parseFloat(r.min), hi = parseFloat(r.max);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return null;
  const pad = (hi - lo) * 0.5, at = Math.max(2, Math.min(98, ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100));
  return <div className="br-range" aria-hidden="true"><i /><b style={{ left: `${at}%` }} /></div>;
}

function Value({ r }) {
  const usual = r.min !== "" && r.max !== "" ? `${r.min} to ${r.max}` : r.max !== "" ? `up to ${r.max}` : r.min !== "" ? `${r.min} or more` : "";
  return (
    <li className={outside(r) ? "br-value br-out" : "br-value"}>
      <div className="br-row"><strong>{r.name}</strong><span>{r.value} {r.unit}</span></div>
      <p>{r.what}</p>
      <Range r={r} />
      <div className="br-row br-small"><em>{STATUS[r.status]}</em>{usual && <span>Usual: {usual} {r.unit}</span>}</div>
    </li>
  );
}

export default function BodyReport({ results, gender }) {
  const groups = useMemo(() => bodyReport(results), [results]);
  const [key, setKey] = useState(null);
  const chosen = groups.find((g) => g.key === key) || null;
  const flagged = useMemo(() => new Set(groups.filter((g) => g.flagged).flatMap((g) => g.parts)), [groups]);
  const total = groups.reduce((n, g) => n + g.flagged, 0);
  const newest = results.reduce((d, r) => (new Date(r.at) > d ? new Date(r.at) : d), new Date(0));
  return (
    <div className="br">
      <Body3D male={/^m/i.test(gender || "")} flagged={flagged} chosen={chosen} onPick={(hits) => { const g = groups.find((x) => x.parts.some((p) => hits.includes(p))); if (g) setKey(g.key); }} />
      <div className="br-side">
        <p className="br-summary">{total ? `${total} of your ${results.length} values ${total === 1 ? "is" : "are"} outside the usual range.` : `All ${results.length} values with a usual range are within it.`} Latest result: {newest.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.</p>
        <div className="br-chips">
          <button type="button" aria-pressed={!chosen} onClick={() => setKey(null)}>Whole body</button>
          {groups.map((g) => <button type="button" key={g.key} className={g.flagged ? "br-out" : ""} aria-pressed={g.key === key} onClick={() => setKey(g.key)}>{g.title}{g.flagged > 0 && <b>{g.flagged}</b>}</button>)}
        </div>
        {(chosen ? [chosen] : groups).map((g) => (
          <section key={g.key}>
            <h3>{g.title}</h3>
            <p className="br-about">{g.about}</p>
            <ul>{g.items.map((r) => <Value key={r.test + r.name} r={r} />)}</ul>
          </section>
        ))}
        <p className="br-note">The picture is a general model, not a scan of you. A value outside the usual range does not by itself mean illness. Please go through your results with your doctor.</p>
        <p className="br-note">3D anatomy: <a href="https://humanatlas.io" target="_blank" rel="noreferrer">HuBMAP Human Reference Atlas</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, simplified. Stomach and gallbladder: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. The thyroid is our drawing.</p>
      </div>
    </div>
  );
}
