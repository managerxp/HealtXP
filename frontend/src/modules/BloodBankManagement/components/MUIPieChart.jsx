import { ThemeProvider, styled } from "@mui/material/styles";
import { PieChart } from "@mui/x-charts/PieChart";
import { myTheme } from "../../../utils/MuiTheme";
import { useDrawingArea } from "@mui/x-charts/hooks";
import { legendClasses } from "@mui/x-charts/ChartsLegend";

function MUIPieChart({ data, total }) {
  const settings = {
    margin: { right: 5 },
    width: 220,
    height: 220,
    hideLegend: false,
  };

  const StyledText = styled("text")(({ theme }) => ({
    fill: theme.palette.text.primary,
    textAnchor: "middle",
    dominantBaseline: "central",
    fontSize: 20,
  }));

  function PieCenterLabel({ children }) {
    const { width, height, left, top } = useDrawingArea();
    return (
      <StyledText x={left + width / 2} y={top + height / 2}>
        {children}
      </StyledText>
    );
  }

  return (
    <ThemeProvider theme={myTheme}>
      <PieChart
        series={[
          {
            innerRadius: 70,
            outerRadius: 100,
            data,
            arcLabel: "value",
            cornerRadius: 10,
            paddingAngle: 3,
            highlightScope: { fade: "global", highlight: "item" },
            faded: { innerRadius: 30, additionalRadius: -30, color: "gray" },
          },
        ]}
        slotProps={{
          centerLabel: {
            text: `${data.length}`,
            style: { fontSize: 24, fontWeight: 700 },
            additionalText: "Total Units", // appears below
            additionalTextStyle: { fontSize: 12, opacity: 0.7 },
          },

          legend: {
            sx: {
              //   border: "1px solid pink",
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "10px 30px",
              justifyItems: "start",
              marginTop: "40px",
              //   gap: "40px",
              // CSS-in-JS
              //   [`.${legendClasses.mark}`]: {
              //     height: 10,
              //     width: 10,
              //     display: "flex",
              //   },
              // CSS class
              [".MuiChartsLegend-series"]: {
                gap: "18px",
                display: "flex",
              },
            },
            direction: "horizontal",
            position: {
              vertical: "bottom",
              horizontal: "center",
            },
          },
        }}
        {...settings}
      >
        {" "}
        <PieCenterLabel>
          {total > 0 ? total : ""} {total <= 0 ? "" : "Pouches"}
        </PieCenterLabel>
      </PieChart>
    </ThemeProvider>
  );
}

export default MUIPieChart;
