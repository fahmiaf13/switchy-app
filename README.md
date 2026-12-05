# Switchy

A desktop configurator for keyboards running [QMK](https://qmk.fm) firmware. Remap keys and tune RGB lighting with a live preview, in English or Indonesian, without reflashing the keyboard.

Built with Tauri 2 (Rust) and React 19 + Tailwind CSS 4.

## Features

- **Keymap**: edit every layer on your keyboard's real layout (from its definition file) or on a plain row × column grid. Pick keycodes from categories or type any QMK expression, e.g. `LT(1, KC_SPC)`, `MT(MOD_LCTL, KC_A)`, `LSFT(KC_1)`.
- **Lighting**: brightness, effect, speed and colour for RGB Matrix, RGB Light (underglow), LED Matrix and Backlight, with an animated preview of the effect. The preview mirrors what you type on the real keyboard.
- **Safe changes**: lighting changes show on the keyboard right away but stay temporary until you click **Save**; they are undone on **Revert**, on disconnect and when you close the app.
- **Hotplug**: keyboards appear and disappear from the device list as you plug and unplug them.
- **Macros**: in development (the tab is visible but disabled).

## Requirements

- A QMK keyboard whose firmware can be configured live over USB (dynamic keymap over raw HID, protocol v12 / QMK 0.19 or newer), connected with a **USB** cable.
- To build: [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) (stable) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS (on Windows: WebView2 and the MSVC build tools).

## Development

```sh
pnpm install
pnpm tauri dev      # run the app with hot reload
pnpm test           # unit tests (Vitest)
pnpm tauri build    # release build and installer in src-tauri/target/release/bundle
```

`pnpm dev` alone starts only the web UI in a browser. It cannot talk to keyboards, because HID access lives in the Rust backend.

### Landing page

The website lives in `website/` (Nuxt 4, static) and has its own dependencies. Its hero preview reuses the app's effect simulation (`src/lib/lighting/simulation.ts`) through the `@switchy` alias.

```sh
cd website
pnpm install
pnpm dev            # http://localhost:3000
pnpm generate       # static build in website/.output/public
```

`.github/workflows/deploy-website.yml` publishes it to GitHub Pages on every push to `main` that touches it.

## Project structure

```
index.html, splashscreen.html   app and splash windows (Vite entry pages)
src/
  main.tsx, App.tsx             app entry and shell (header, devices, tabs)
  splash.ts                     splash screen script
  app/                          app-wide pieces: status message, header
  assets/  styles/              logo, global CSS (Tailwind theme)
  i18n/                         t() and language switch; en.ts / id.ts texts
  lib/                          logic without UI
    keyboard/                   protocol commands, keycodes, KLE layouts,
                                definitions, macros
    lighting/                   effect lists, effect simulation, send queue
                                and unsaved-change tracking
    format.ts                   small shared formatters
  components/                   shared UI: buttons, cards, inputs, icons
  features/                     one folder per screen
    devices/                    device list, hotplug polling, getting started
    keymap/                     keymap tab, keyboard view, keycode picker
    lighting/                   lighting tab, channel cards, effect select,
                                live preview
    macro/                      macro editor (in development)
src-tauri/                      Rust backend
  src/hid.rs                    raw HID transport (usage page 0xFF60, usage 0x61)
  src/definitions.rs            saved keyboard definitions (app data folder)
  src/settings.rs               app settings such as the language
  src/window.rs                 window sizing and the splash screen
  src/lib.rs                    wires the modules and commands together
  tauri.conf.json               windows, CSP and bundle settings
tests/                          unit tests (Vitest), one file per module
website/                        landing page (Nuxt), deployed to GitHub Pages
.github/workflows/release.yml   Windows + macOS release builds
.github/workflows/deploy-website.yml  landing page to GitHub Pages
```

Imports use the `@/` alias for `src/` (e.g. `@/lib/keyboard/protocol`), set in
`tsconfig.json` and `vite.config.ts`. Unit tests live in `tests/` and import the
code the same way.

## Notes

- **Keyboard definitions**: load your keyboard's definition `.json` (usually provided by its maker) to see its physical layout and the effect names its firmware uses. It is remembered per vendor/product ID.
- **Effect names**: QMK numbers effects only among those compiled into the firmware. Switchy checks how many effects the firmware has and warns when the definition's list does not match.
- **Typing-reactive effects** (Solid Reactive, Splash…) stay dark until keys are pressed, both on the keyboard and in the preview.
- **Icons**: Phosphor icons from [Iconify](https://iconify.design), bundled at build time with `@iconify/tailwind4` (no network needed).
- **Security**: the app ships with a strict Content Security Policy (see `tauri.conf.json`); scripts load only from the app itself.

## Troubleshooting

- **Keyboard not listed**: use a USB cable (live configuration does not work over Bluetooth or 2.4 GHz), make sure the firmware supports live configuration, and close other configurator apps that talk to the keyboard at the same time (browser-based configurators, vendor software), since their replies can get mixed up.
- **"Keyboard does not support command"**: the firmware uses an older protocol version, or that feature (e.g. a lighting type or macros) is not compiled in.
