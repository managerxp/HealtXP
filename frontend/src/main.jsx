import "./utils/authFetch.js"; // must run before any request
import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import "./index.css";
import "./theme/tokens.css";
import "./components/motion/motion.css";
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
    <ThemeProvider theme={myTheme}>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);
