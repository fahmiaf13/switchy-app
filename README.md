<div align="center">

<img src="src/assets/logo.png" alt="Switchy logo" width="128" />

# Switchy

**Make your QMK keyboard yours.**

A desktop configurator for keyboards running [QMK](https://qmk.fm) firmware.
Remap keys and tune RGB lighting with a live preview, without reflashing.

[![Latest release](https://img.shields.io/github/v/release/fahmiaf13/switchy-app?style=flat-square&color=fbc04e&labelColor=1e1a14)](https://github.com/fahmiaf13/switchy-app/releases/latest)
![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-fbc04e?style=flat-square&labelColor=1e1a14)
![Tauri 2](https://img.shields.io/badge/Tauri-2-fbc04e?style=flat-square&labelColor=1e1a14&logo=tauri)
[![License: MIT](https://img.shields.io/badge/license-MIT-fbc04e?style=flat-square&labelColor=1e1a14)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-fbc04e?style=flat-square&labelColor=1e1a14&logo=react)

[Download](#download) · [User guide](#user-guide) · [Troubleshooting](#troubleshooting) · [Development](#development)

</div>

---

## Contents

- [Features](#features)
- [Download](#download)
- [Requirements](#requirements)
- [User guide](#user-guide)
  - [Connecting a keyboard](#connecting-a-keyboard)
  - [Keyboard definitions](#keyboard-definitions)
  - [Keymap](#keymap)
  - [Lighting](#lighting)
  - [Backup and restore](#backup-and-restore)
  - [Updates](#updates)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
  - [Project structure](#project-structure)
  - [Landing page](#landing-page)
  - [Releasing a new version](#releasing-a-new-version)
- [Technical notes](#technical-notes)
- [License](#license)

## Features

| | |
|---|---|
| ⌨️ **Keymap per layer** | Edit every layer on your keyboard's real layout, or on a plain row × column grid. Pick keycodes from categories or type any QMK expression. |
| 💡 **Lighting with live preview** | Brightness, effect, speed and colour for RGB Matrix, RGB Light (underglow), LED Matrix and Backlight, with an animated preview that mirrors what you type. |
| 🛡️ **Safe changes** | Lighting changes show on the keyboard right away but stay temporary until you click **Save**. |
| 💾 **Backup and restore** | Save a keyboard's keymap, layout options, lighting and macros to a file and load it back later. |
| 🔄 **Automatic updates** | Switchy checks for new versions on start-up and installs them with one click. |
| 🔌 **Hotplug** | Keyboards appear and disappear from the device list as you plug and unplug them. |
| 🌏 **English & Indonesian** | Switch the interface language with one click. |
| 🧪 **Macros** | In development: the tab is visible but disabled for now. |

## Download

Get the latest installer from the **[Releases page](https://github.com/fahmiaf13/switchy-app/releases/latest)**:

| System | File |
|---|---|
| Windows 10/11 | `Switchy_<version>_x64-setup.exe` (or the `.msi`) |
| macOS (Apple Silicon and Intel) | `Switchy_<version>_universal.dmg` |

> [!NOTE]
> The builds are not code-signed yet, so your system may warn you the first time:
> - **Windows** (SmartScreen): click **More info → Run anyway**.
> - **macOS** (Gatekeeper): right-click the app, choose **Open**, then **Open** again.

## Requirements

- A **QMK keyboard** whose firmware can be configured live over USB: dynamic keymap over raw HID, protocol v12 (QMK 0.19 or newer).
- A **USB cable**. Live configuration does not work over Bluetooth or 2.4 GHz.

## User guide

### Connecting a keyboard

1. Plug the keyboard in with a USB cable.
2. Open Switchy. Compatible keyboards appear in the **Devices** list. If yours is missing, click **Rescan**.
3. Click **Connect**. The keymap and lighting tabs unlock.

### Keyboard definitions

A definition is a `.json` file, usually provided by the keyboard's maker, that describes its physical layout, layout options and lighting effect names.

- Switchy ships with definitions for about 2,000 keyboards. When a keyboard is in that list, its layout appears automatically (marked **Built-in**).
- Otherwise, load the definition once and Switchy remembers it for that keyboard (by vendor and product ID). A definition you load always takes priority over the built-in one; **Forget definition** goes back to the built-in one, if any.
- Without any definition, Switchy shows the keymap as a plain row × column grid.

### Keymap

- Pick a **layer**, click a key, then choose a new keycode from the picker.
- Or type any QMK expression in the input, for example:

  | Expression | Meaning |
  |---|---|
  | `LT(1, KC_SPC)` | Space when tapped, layer 1 while held |
  | `MT(MOD_LCTL, KC_A)` | A when tapped, Ctrl while held |
  | `LSFT(KC_1)` | Shift + 1 (`!`) |

- Keymap changes are written to the keyboard immediately.

### Lighting

- Choose an **effect**, then tune **brightness**, **speed** and **colour**. The preview beside the controls animates the effect on your keyboard's layout.
- Changes are **temporary** until you click **Save**. They are undone when you click **Revert**, disconnect the keyboard or close the app.
- Typing-reactive effects (Solid Reactive, Splash…) stay dark until keys are pressed, on the keyboard and in the preview. Click keys in the preview to try them.

### Backup and restore

- **Backup** saves the keymap, layout options, lighting and macros of the connected keyboard to a file.
- **Restore** loads a backup onto a keyboard. Switchy checks that the file belongs to the same keyboard and shows what will be replaced before writing.

### Updates

- A few seconds after start-up, Switchy checks GitHub for a newer release. When there is one, an **Update vX.Y.Z** button appears in the header.
- Click it to read what's new, then **Install and restart**. Unsaved lighting changes are reverted first.
- To check by hand, click the update icon next to the language switch.
- Updates are signed: Switchy only installs a download whose signature matches the key built into the app.

## Troubleshooting

<details>
<summary><b>My keyboard is not listed</b></summary>

- Use a USB cable, not Bluetooth or a 2.4 GHz dongle.
- Make sure the firmware supports live configuration (dynamic keymap over raw HID).
- Close other configurator apps that talk to the keyboard at the same time (browser-based configurators, vendor software): their replies can get mixed up.
- Click **Rescan**.

</details>

<details>
<summary><b>"Keyboard does not support command"</b></summary>

The firmware uses an older protocol version, or that feature (for example a lighting type or macros) is not compiled into the firmware.

</details>

<details>
<summary><b>The effect names look wrong or shifted</b></summary>

QMK numbers effects only among those compiled into the firmware, so a definition file can list them differently. Switchy checks how many effects the firmware has and warns when the definition's list does not match.

</details>

<details>
<summary><b>A lighting effect does nothing</b></summary>

Reactive effects only light up while you type. Press a few keys, or click keys in the preview.

</details>

## Development

**Prerequisites:** [Node.js](https://nodejs.org) 20+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) (stable) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS (on Windows: WebView2 and the MSVC build tools).

```sh
pnpm install
pnpm tauri dev      # run the app with hot reload
pnpm test           # unit tests (Vitest)
pnpm build:definitions  # refresh the built-in keyboard definitions
pnpm tauri build    # release build; installers in src-tauri/target/release/bundle
```

> [!IMPORTANT]
> Release builds sign their update bundles, so `pnpm tauri build` needs the updater private key in the environment (see [Updater signing key](#updater-signing-key)). In PowerShell:
> ```powershell
> $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw "$HOME\.tauri\switchy-updater.key"
> $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
> pnpm tauri build
> ```

`pnpm dev` alone starts only the web UI in a browser. It cannot talk to keyboards, because HID access lives in the Rust backend.

**Built with:** [Tauri 2](https://tauri.app) (Rust, hidapi) · [React 19](https://react.dev) · [Tailwind CSS 4](https://tailwindcss.com) · [Vite](https://vite.dev) · [Vitest](https://vitest.dev) · [Phosphor icons](https://phosphoricons.com) via [Iconify](https://iconify.design)

### Project structure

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
                                definitions, macros, backups
    lighting/                   effect lists, effect simulation, send queue
                                and unsaved-change tracking
    format.ts                   small shared formatters
  components/                   shared UI: buttons, cards, inputs, icons
  features/                     one folder per screen
    devices/                    device list, hotplug polling, getting started
    keymap/                     keymap tab, keyboard view, keycode picker
    lighting/                   lighting tab, channel cards, effect select,
                                live preview
    backup/                     backup and restore controls
    update/                     update check, download and restart
    macro/                      macro editor (in development)
src-tauri/                      Rust backend
  src/hid.rs                    raw HID transport (usage page 0xFF60, usage 0x61)
  src/definitions.rs            saved and built-in keyboard definitions
  resources/definitions/        built-in definitions (GPL-3.0 data, see NOTICE.md)
  src/backup.rs                 reading and writing backup files
  src/settings.rs               app settings such as the language
  src/window.rs                 window sizing and the splash screen
  src/lib.rs                    wires the modules and commands together
  tauri.conf.json               windows, CSP and bundle settings
tests/                          unit tests (Vitest), one file per module
scripts/sync-version.mjs        copies the version into Cargo.toml (pnpm version)
scripts/release-notes.mjs       release notes from commit messages
scripts/build-definitions.mjs   rebuilds src-tauri/resources/definitions
website/                        landing page (Astro + React), deployed on Vercel
.github/workflows/release.yml   Windows + macOS release builds
```

Imports use the `@/` alias for `src/` (e.g. `@/lib/keyboard/protocol`), set in `tsconfig.json` and `vite.config.ts`. Unit tests live in `tests/` and import the code the same way.

### Landing page

The website lives in `website/`: [Astro](https://astro.build) with React, generated as a static site, English at `/` and Indonesian at `/id/`. It has its own dependencies.

It reuses the app instead of copying it:

- **Components**: `website/` uses the same `@/` alias as the app, so it imports app components directly, e.g. `Card`, `buttonClass` and icons from `@/components/…`, rendered to plain HTML at build time. The animated hero keyboard is the app's own `EffectPreview` (Lighting tab), the only part that runs as React in the browser.
- **Design tokens**: colours, font, shadows and animations live in `src/styles/theme.css`, imported by both the app and the site.

Keep app code that the site imports safe for server rendering (no `window`/`document` access when a module loads).

Shared components accept a `className` to restyle them: `cx()` (in `src/components/ui.tsx`) uses [tailwind-merge](https://github.com/dcastil/tailwind-merge), so a conflicting class passed in wins, e.g. `<Card className="bg-white">`. When adding a custom token to `theme.css` (a new shadow or animation), add it to the `extendTailwindMerge` config there too.

```sh
cd website
pnpm install
pnpm dev            # http://localhost:4321
pnpm build          # static build in website/dist
```

**Deploying on Vercel:** import the repository, set **Root Directory** to `website` and keep **"Include files outside the root directory in the Build Step"** enabled (the site imports from `../src`). The build settings come from `website/vercel.json`, which also skips builds when neither the site nor the app code it uses changed.

### Releasing a new version

Switchy follows [Semantic Versioning](https://semver.org): **patch** for bug fixes (`0.1.0` → `0.1.1`), **minor** for new features (`0.1.1` → `0.2.0`), **major** for breaking changes or the first stable release (`1.0.0`).

`package.json` is the single source of the version: `tauri.conf.json` reads it from there, and `scripts/sync-version.mjs` copies it into `Cargo.toml` and `Cargo.lock`.

1. Commit everything first (the working tree must be clean).
2. Bump the version, then push the commit and its tag:
   ```sh
   pnpm version patch          # or: minor / major
   git push --follow-tags
   ```
   This updates `package.json`, `Cargo.toml` and `Cargo.lock`, commits them as `chore: release vX.Y.Z` and tags the commit `vX.Y.Z`.
3. The tag starts the **Release** workflow: it runs the tests, builds the Windows and macOS installers and attaches them to a **draft** release.
4. Review the draft on GitHub, edit the release notes if needed and click **Publish release**. Only published releases appear on the Releases page, on the website's download button and in the in-app updater. The release notes are shown in the app's update dialog.

#### Release notes

The release description is written automatically by `scripts/release-notes.mjs` from the commit messages since the previous tag, grouped by [Conventional Commits](https://www.conventionalcommits.org) type: `feat:` → ✨ New, `fix:` → 🐛 Fixes, `perf:` → ⚡ Improvements, messages without a type → Other changes. `chore`, `docs`, `refactor`, `test`, `ci`, `build` and `style` commits, and commits that only touch `website/`, are left out. Preview the notes for the next release with:

```sh
node scripts/release-notes.mjs
```

The app's update dialog shows the part above the `---` line; below it are the download instructions.

#### Updater signing key

The in-app updater only installs bundles signed with Switchy's updater key (this is separate from Windows/macOS code signing).

- The **public key** is in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).
- The **private key** stays outside the repository (`~/.tauri/switchy-updater.key`). The release workflow reads it from two repository secrets (**Settings → Secrets and variables → Actions**):

  | Secret | Value |
  |---|---|
  | `TAURI_SIGNING_PRIVATE_KEY` | the full contents of `switchy-updater.key` |
  | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | the key's password (empty if it has none) |

> [!WARNING]
> Back up the private key somewhere safe. If it is lost, installed copies of Switchy can no longer be updated automatically: users would have to download the next version by hand.

The updater looks for `latest.json` in the latest published release, which the release workflow uploads together with the installers.

## Technical notes

- **Architecture**: the Rust backend is a thin raw HID pipe (list, connect, send 32-byte reports). The configuration protocol, keycodes, layouts and lighting logic live in the TypeScript frontend.
- **Effect preview**: an in-browser simulation of QMK's `rgb_matrix` animations using the same 8-bit math and timing, so the preview moves like the real keyboard.
- **Storage**: definitions and settings are saved as files in the app data folder (`%APPDATA%\com.switchy.app` on Windows).
- **Icons**: Phosphor icons from Iconify, bundled at build time with `@iconify/tailwind4`, so the app works offline.
- **Security**: the app ships with a strict Content Security Policy (see `tauri.conf.json`); scripts load only from the app itself.

## License

Switchy is released under the [MIT License](LICENSE). © 2026 fahmiaf13

The built-in keyboard definitions in [src-tauri/resources/definitions](src-tauri/resources/definitions) come from a public, community-maintained collection and are licensed under GPL-3.0. They are shipped as a separate data file with their own license; see [NOTICE.md](src-tauri/resources/definitions/NOTICE.md) for the source and how to rebuild them.
