import React from "react";
import ReactDOM from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import App from "./App";
import { loadLangSetting } from "@/i18n";
import "@/styles/index.css";

/** Keep the splash screen up at least this long so it doesn't just flash. */
const MIN_SPLASH_MS = 1800;
const started = performance.now();

// Apply the saved language (the main window is still hidden behind the splash).
loadLangSetting();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// The main window starts hidden; reveal it once React has rendered.
requestAnimationFrame(() => {
  const wait = Math.max(0, MIN_SPLASH_MS - (performance.now() - started));
  setTimeout(() => {
    invoke("close_splashscreen").catch(() => {
      // Not running inside Tauri (e.g. plain browser during `pnpm dev`).
    });
  }, wait);
});
