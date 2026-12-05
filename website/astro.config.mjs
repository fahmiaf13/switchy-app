// @ts-check
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const appSrc = fileURLToPath(new URL("../src", import.meta.url));

// Static landing page, deployed on Vercel (see vercel.json).
// React components and logic come straight from the app (../src) via "@/".
export default defineConfig({
  integrations: [react()],

  // English at "/", Indonesian at "/id/".
  i18n: {
    locales: ["en", "id"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: false },
  },

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      // Same alias as the app, so its files (which import "@/...") work here unchanged.
      alias: { "@": appSrc },
      // App files would otherwise pick React from the app's node_modules:
      // two copies of React break hooks. On Vercel only website/ is installed, so the
      // packages app files import must come from here (@tauri-apps/api for i18n,
      // tailwind-merge for cx).
      dedupe: ["react", "react-dom", "@tauri-apps/api", "tailwind-merge"],
    },
    server: { fs: { allow: [".."] } },
  },
});
