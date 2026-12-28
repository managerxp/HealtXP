import { useEffect, useRef, useState } from "react";

// Opens one DICOM file from the scanner: window (contrast), level (brightness), zoom, rotate, invert, and the details stored in the file.
const FILES = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");
const btn = { padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 14, border: "1px solid #52525b", background: "#27272a", color: "#fff", cursor: "pointer" };
const same = (a, b) => String(a).toLowerCase().replace(/[\^\s,]+/g, " ").trim() === String(b).toLowerCase().replace(/[\^\s,]+/g, " ").trim();

export default function DicomViewer({ url, patientName, onClose }) {
  const canvas = useRef(null), pixels = useRef(null);
  const [info, setInfo] = useState(null), [error, setError] = useState(""), [range, setRange] = useState([0, 1]);
  const [width, setWidth] = useState(1), [level, setLevel] = useState(0), [zoom, setZoom] = useState(1), [turn, setTurn] = useState(0), [invert, setInvert] = useState(false);

  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ default: daikon }, response] = await Promise.all([import("daikon"), fetch(FILES + url, { credentials: "include" })]);
        if (!response.ok) throw new Error("The file could not be opened");
        const image = daikon.Series.parseImage(new DataView(await response.arrayBuffer()));
        if (!image) throw new Error("This is not a readable DICOM image");
        const cols = image.getCols(), rows = image.getRows(), color = image.getNumberOfSamplesPerPixel() > 1;
        let data, min = 0, max = 255;
        if (color) {
          const raw = new Uint8Array(image.getRawData()); // 8-bit colour, one pixel after another
          data = new Float32Array(cols * rows * 3);
          for (let i = 0; i < data.length; i++) data[i] = raw[i];
        } else {
          const out = image.getInterpretedData(false, true, 0);
          data = out.data; min = out.min; max = out.max;
        }
        if (cancelled) return;
        pixels.current = { data, cols, rows, color, flip: image.getPhotometricInterpretation()?.trim() === "MONOCHROME1" };
        const w = image.getWindowWidth(), c = image.getWindowCenter();
        setRange([min, max]);
        setWidth(Number.isFinite(w) && w > 0 ? w : Math.max(1, max - min));
        setLevel(Number.isFinite(c) ? c : (max + min) / 2);
        setInfo({ name: image.getPatientName(), id: image.getPatientID(), modality: image.getModality(), date: [].concat(image.getStudyDate() ?? []).filter((d) => d instanceof Date).map((d) => d.toLocaleDateString())[0] ?? "", size: `${cols} x ${rows}` });
      } catch (e) { if (!cancelled) setError(e.message || "This file could not be read"); }
    })();
    return () => { cancelled = true; };
  }, [url]);

  useEffect(() => {
    const p = pixels.current, c = canvas.current;
    if (!p || !c || !info) return;
    c.width = p.cols; c.height = p.rows;
    const g = c.getContext("2d"), img = g.createImageData(p.cols, p.rows);
    const lo = level - width / 2, span = Math.max(width, 1e-6), flip = p.flip !== invert;
    for (let i = 0, n = p.cols * p.rows; i < n; i++) {
      for (let k = 0; k < (p.color ? 3 : 1); k++) {
        let v = Math.max(0, Math.min(255, ((p.data[p.color ? i * 3 + k : i] - lo) / span) * 255));
        if (flip) v = 255 - v;
        if (p.color) img.data[i * 4 + k] = v; else img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      }
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, [info, width, level, invert]);

  const mismatch = info?.name && patientName && !same(info.name, patientName);
  const [lo, hi] = range;
  return (
    <div role="dialog" aria-label="DICOM viewer" style={{ position: "fixed", inset: 0, background: "#000", zIndex: 2000, display: "flex", flexDirection: "column", color: "#fff" }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", padding: 10, background: "#18181b", flexWrap: "wrap", fontSize: 13 }}>
        <label>Contrast <input type="range" min="1" max={Math.max(2, (hi - lo) * 1.5)} value={width} onChange={(e) => setWidth(+e.target.value)} aria-label="Contrast" /></label>
        <label>Brightness <input type="range" min={lo} max={hi} value={level} onChange={(e) => setLevel(+e.target.value)} aria-label="Brightness" /></label>
        <label>Zoom <input type="range" min="0.5" max="4" step="0.1" value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label>
        <button style={btn} onClick={() => setTurn((turn + 90) % 360)}>Rotate</button>
        <button style={btn} onClick={() => setInvert(!invert)}>Invert</button>
        <button style={{ ...btn, marginLeft: "auto", background: "#fff", color: "#111" }} onClick={onClose}>Close (Esc)</button>
      </div>
      {info && <div style={{ padding: "6px 12px", background: "#101012", fontSize: 13 }}>
        From the file: {info.name || "no name"} - ID {info.id || "none"} - {info.modality} - {info.date} - {info.size}
        {mismatch && <b style={{ color: "#fbbf24", marginLeft: 10 }}>The name in this file ({info.name}) is different from the patient on this order ({patientName}). Check before reporting.</b>}
      </div>}
      <div style={{ flex: 1, overflow: "auto", display: "grid", placeItems: "center" }}>
        {error ? <p role="alert" style={{ color: "#fca5a5" }}>{error}. Ask the radiographer to export it as JPG or PNG.</p> : !info ? <p>Opening...</p> :
          <canvas ref={canvas} aria-label="DICOM image" style={{ maxWidth: "95%", maxHeight: "80vh", transform: `scale(${zoom}) rotate(${turn}deg)`, transition: "transform .15s" }} />}
      </div>
    </div>
  );
}
