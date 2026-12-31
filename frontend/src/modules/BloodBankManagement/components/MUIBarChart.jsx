import { Bar, BarChart, ResponsiveContainer, XAxis } from "../../../components/rechartsCompat.jsx";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner.jsx";

function MUIBarChart({ donationStats, loading }) {
  if (loading) return <OverlaySpinner />;

  const keys = [...new Set(donationStats.flatMap((obj) => Object.keys(obj).filter((k) => k !== "label")))];

  return (
    <ResponsiveContainer height={300}>
      <BarChart data={donationStats}>
        <XAxis dataKey="label" />
        {keys.map((key) => <Bar key={key} dataKey={key} name={key} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export default MUIBarChart;
