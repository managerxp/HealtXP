import { CHART_COLORS, HxDonut } from "../../../components/Charts";

function MUIPieChart({ data, total }) {
  const slices = data.map((d, i) => ({ name: d.label, value: Number(d.value) || 0, color: CHART_COLORS[i % CHART_COLORS.length] }));
  return (
    <div style={{ width: 220, height: 280, textAlign: "center" }}>
      <div style={{ height: 250 }}>
        {slices.some((s) => s.value > 0) && <HxDonut data={slices} />}
      </div>
      {total > 0 && <strong>{total} Pouches</strong>}
    </div>
  );
}

export default MUIPieChart;
