import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

// Static site for GitHub Pages. NUXT_APP_BASE_URL is set by the deploy workflow
// ("/switchy-app/"); locally the site runs at "/".
export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  ssr: true,
  devtools: { enabled: false },
  css: ["~/assets/css/main.css"],

  // "@switchy/..." points at the app's src/, so the site reuses app logic
  // (e.g. the lighting effect simulation) instead of copying it.
  alias: {
    "@switchy": fileURLToPath(new URL("../src", import.meta.url)),
  },

  app: {
    head: {
      htmlAttrs: { lang: "en" },
      title: "Switchy · QMK keyboard configurator",
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          name: "description",
          content:
            "Switchy is a free desktop app to remap keys and tune RGB lighting on QMK keyboards, with a live effect preview. No reflashing needed.",
        },
        { name: "theme-color", content: "#fcf1e3" },
        { property: "og:title", content: "Switchy · QMK keyboard configurator" },
        { property: "og:description", content: "Remap keys and tune RGB lighting on QMK keyboards, live, without reflashing." },
        { property: "og:type", content: "website" },
      ],
      link: [{ rel: "icon", type: "image/png", href: "logo.png" }],
    },
  },

  vite: {
    plugins: [tailwindcss()],
    // Allow importing files from the app's src/ (outside this folder).
    server: { fs: { allow: [".."] } },
  },
});
