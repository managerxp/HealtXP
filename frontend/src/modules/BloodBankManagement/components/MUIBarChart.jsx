import { BarChart } from "@mui/x-charts";
import { myTheme } from "../../../utils/MuiTheme.js";
import { ThemeProvider } from "@mui/material/styles";
import OverlaySpinner from "../../../components/ui/OverlaySpinner/OverlaySpinner.jsx";

function MUIBarChart({ donationStats, loading }) {
  if (loading) return <OverlaySpinner />;

  // function valueFormatter(value) {
  //   return `${value}mm`;
  // }

  const chartSetting = {
    yAxis: [
      {
        label: "donations",
        width: 60,
      },
    ],
    height: 300,
  };

  const keys = [
    ...new Set(
      donationStats.flatMap((obj) =>
        Object.keys(obj).filter((k) => k !== "label")
      )
    ),
  ];

  const series = keys.map((key) => ({
    dataKey: key,
    label: key,
  }));
  // console.log(series);

  return (
    <ThemeProvider theme={myTheme}>
      <BarChart
        dataset={donationStats}
        xAxis={[{ dataKey: "label" }]}
        series={series}
        {...chartSetting}
      />
    </ThemeProvider>
  );
}

export default MUIBarChart;
