/**
 * Splash screen script (a module file rather than inline, so the strict CSP
 * in tauri.conf.json can stay free of 'unsafe-inline' for scripts).
 */

// The app version comes from package.json at build time (see vite.config.ts).
const version = document.getElementById("splash-version");
if (version) version.textContent = `v${__APP_VERSION__}`;

// Same storage key as LANG_STORAGE_KEY in src/i18n.ts (not imported, to keep
// React out of the splash bundle). English unless the user picked Indonesian.
try {
  if (localStorage.getItem("switchy:lang") === "id") {
    document.documentElement.lang = "id";
    const set = (id: string, text: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set("splash-text", "Memuat konfigurator");
    set("splash-subtitle", "Konfigurator keyboard QMK");
    document.getElementById("splash-progress")?.setAttribute("aria-label", "Memuat");
  }
} catch {
  // storage unavailable: keep English
}
