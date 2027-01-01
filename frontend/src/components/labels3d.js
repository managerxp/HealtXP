// Name tags beside a 3D picture, each joined by a thin line to the part it names.
import { Vector3 } from "three";
import "./Explain.css";

const NS = "http://www.w3.org/2000/svg";

// list() gives [{ text, at: Vector3, side: -1 left | 1 right, hot }] for what is on screen now
export function labels(host, camera, list) {
  const layer = document.createElement("div"), svg = document.createElementNS(NS, "svg"), p = new Vector3(), tags = new Map();
  layer.className = "lb-layer"; layer.setAttribute("aria-hidden", "true"); layer.appendChild(svg); host.appendChild(layer);
  return {
    update() {
      const w = host.clientWidth, h = host.clientHeight, sides = { [-1]: [], 1: [] }, used = new Set();
      for (const item of list()) {
        p.copy(item.at).project(camera);
        if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 0.96) continue;
        let tag = tags.get(item.text);
        if (!tag) {
          tag = { el: document.createElement("span"), line: document.createElementNS(NS, "polyline"), dot: document.createElementNS(NS, "circle") };
          tag.dot.setAttribute("r", "3.5"); svg.appendChild(tag.dot);
          tag.el.textContent = item.text; layer.appendChild(tag.el); svg.appendChild(tag.line); tags.set(item.text, tag);
        }
        used.add(item.text);
        sides[item.side].push({ tag, hot: item.hot, x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h });
      }
      for (const side of [-1, 1]) {
        let low = 6;
        for (const t of sides[side].sort((a, b) => a.y - b.y)) {
          t.tag.el.hidden = false;
          if (t.tag.at !== w) { t.tag.at = w; t.tag.wide = t.tag.el.offsetWidth; } // measuring is slow, so only when the picture changes size
          const top = Math.min(h - 30, Math.max(low, t.y - 12)), wide = t.tag.wide, left = side < 0 ? 8 : w - 8 - wide, edge = side < 0 ? left + wide : left;
          low = top + 27;
          const key = `${left} ${top} ${t.x.toFixed(1)} ${t.y.toFixed(1)} ${!!t.hot}`;
          if (t.tag.key === key) continue; // it has not moved
          t.tag.key = key;
          t.tag.el.className = t.hot ? "lb-hot" : ""; t.tag.el.style.transform = `translate(${left}px, ${top}px)`;
          t.tag.line.setAttribute("points", `${edge},${top + 12} ${edge - side * 10},${top + 12} ${t.x},${t.y}`);
          t.tag.line.style.display = ""; t.tag.line.setAttribute("class", t.hot ? "lb-hot" : "");
          t.tag.dot.setAttribute("cx", t.x); t.tag.dot.setAttribute("cy", t.y); t.tag.dot.style.display = ""; t.tag.dot.setAttribute("class", t.hot ? "lb-hot" : "");
        }
      }
      for (const [text, tag] of tags) if (!used.has(text)) { tag.key = ""; tag.el.hidden = true; tag.line.style.display = "none"; tag.dot.style.display = "none"; }
    },
    remove() { layer.remove(); },
  };
}
