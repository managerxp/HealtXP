import React from "react";
import ReactDOM from "react-dom/client";
import { ChakraProvider } from "@chakra-ui/react";
import { ThemeProvider } from "@mui/material/styles";
import "./index.css";
import "./theme/tokens.css";
import theme from "./theme/theme";
import { myTheme } from "./utils/MuiTheme";
import App from "./App.jsx";

// Unregister any stale service workers (e.g. cached sw.js) to prevent network 503/Response errors
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const reg of registrations) {
      reg.unregister();
    }
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <ThemeProvider theme={myTheme}>
        <App />
      </ThemeProvider>
    </ChakraProvider>
  </React.StrictMode>
);
