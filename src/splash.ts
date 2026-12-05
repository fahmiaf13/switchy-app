/**
 * Splash screen script (a module file rather than inline, so the strict CSP
 * in tauri.conf.json can stay free of 'unsafe-inline' for scripts).
 */
import { invoke } from "@tauri-apps/api/core";

// The app version comes from package.json at build time (see vite.config.ts).
const version = document.getElementById("splash-version");
if (version) version.textContent = `v${__APP_VERSION__}`;

/** Texts that are English in the HTML. React stays out of the splash bundle. */
const TEXTS = {
  en: { "splash-text": "Loading configurator", "splash-subtitle": "QMK keyboard configurator", progress: "Loading" },
  id: { "splash-text": "Memuat konfigurator", "splash-subtitle": "Konfigurator keyboard QMK", progress: "Memuat" },
};

function applyLang(lang: unknown) {
  if (lang !== "en" && lang !== "id") return;
  const texts = TEXTS[lang];
  document.documentElement.lang = lang;
  for (const id of ["splash-text", "splash-subtitle"] as const) {
    const el = document.getElementById(id);
    if (el) el.textContent = texts[id];
  }
  document.getElementById("splash-progress")?.setAttribute("aria-label", texts.progress);
}

// Same keys as src/i18n.ts: a fast localStorage copy first, then the settings
// file shared by dev and built app (see src-tauri/src/settings.rs).
try {
  applyLang(localStorage.getItem("switchy:lang"));
} catch {
  // storage unavailable
}
invoke<string | null>("setting_get", { key: "lang" })
  .then(applyLang)
  .catch(() => undefined);
