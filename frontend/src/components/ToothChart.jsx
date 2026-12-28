// The mouth as a picture, FDI numbering. The patient's right is on the left of the screen, as the dentist sees it.
const ADULT = [[18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]];
const MILK = [[55, 54, 53, 52, 51, 61, 62, 63, 64, 65], [85, 84, 83, 82, 81, 71, 72, 73, 74, 75]];

// outlines drawn crown-down in a 32 x 64 box (an upper tooth); lower teeth are the same shape flipped
const SHAPES = {
  incisor: "M10 34 C10 18 13 4 16 4 C19 4 22 18 22 34 L24 56 Q16 60 8 56 Z",
  canine: "M10 34 C10 16 13 2 16 2 C19 2 22 16 22 34 L24 50 L16 62 L8 50 Z",
  premolar: "M9 34 C8 20 10 6 13 6 C15 6 15 20 16 26 C17 20 17 6 19 6 C22 6 24 20 23 34 L27 52 Q22 60 16 54 Q10 60 5 52 Z",
  molar: "M5 34 C3 18 5 6 8 6 C11 6 11 20 13 28 L19 28 C21 20 21 6 24 6 C27 6 29 18 27 34 L30 52 Q27 60 21 56 Q16 60 11 56 Q5 60 2 52 Z",
};
const kind = (t) => { const p = t % 10; return t > 50 ? (p > 3 ? "molar" : p === 3 ? "canine" : "incisor") : p > 5 ? "molar" : p > 3 ? "premolar" : p === 3 ? "canine" : "incisor"; };

export default function ToothChart({ milk, teeth, colours, label, selected, onPick }) {
  const of = (t) => teeth.find((x) => x.tooth === t);
  return (
    <div style={{ overflowX: "auto" }}>
      {(milk ? MILK : ADULT).map((row, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "center", minWidth: "max-content" }}>
          {row.map((t, n) => {
            const c = of(t), gone = ["missing", "extracted"].includes(c?.condition);
            const text = `Tooth ${t}${c ? `, ${label(c.condition)}` : ""}${c?.note ? `, ${c.note}` : ""}`;
            const number = <span style={{ fontSize: 12, fontWeight: 600 }}>{t}</span>;
            return (
              <button key={t} type="button" onClick={() => onPick(t, c)} aria-label={text} aria-pressed={t === selected} title={text}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "4px 2px", background: t === selected ? "#ccfbf1" : "none", border: 0, borderRadius: 8, cursor: "pointer", color: "#1f2937", marginRight: n === row.length / 2 - 1 ? 14 : 0 }}>
                {i === 1 && number}
                <svg width="32" height="64" viewBox="0 0 32 64" aria-hidden="true">
                  <path d={SHAPES[kind(t)]} transform={i === 1 ? "translate(0 64) scale(1 -1)" : undefined} fill={gone ? "#f3f4f6" : colours[c?.condition] || "#fff"} stroke="#6b7280" strokeWidth="1.5" strokeDasharray={gone ? "4 3" : undefined} />
                  {gone && <path d="M8 20 L24 44 M24 20 L8 44" stroke="#6b7280" strokeWidth="2" />}
                </svg>
                {i === 0 && number}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
