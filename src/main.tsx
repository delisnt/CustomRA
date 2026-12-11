import React from "react";
import "./index.css";
import ReactDOM from "react-dom/client";
import App from "./App";
import { applyScheme, cachedScheme } from "./utils/uiTheme";

// Applica lo schema prima del primo render per evitare il flash bianco.
applyScheme(cachedScheme());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
