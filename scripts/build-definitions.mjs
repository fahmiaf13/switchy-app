#!/usr/bin/env node
/**
 * Builds the keyboard definitions bundled with the app, so a connected
 * keyboard's layout is found by vendor/product id without loading a file.
 *
 * Source: the public, community-maintained collection at
 * https://github.com/the-via/keyboards (GPL-3.0). Its definitions are copied
 * with only the fields Switchy reads, into a separate data file next to its
 * license (src-tauri/resources/definitions/). Switchy's own code stays MIT.
 *
 * Usage:
 *   node scripts/build-definitions.mjs              # download the latest snapshot
 *   node scripts/build-definitions.mjs --ref <sha>  # a specific commit
 *   node scripts/build-definitions.mjs --src <dir>  # an existing checkout (no download)
 *
 * Output format (gzip): `#` comment lines, then one definition per line:
 *   <vvvvpppp>\t<json>      vendor id and product id as 8 lowercase hex digits
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const REPO = "the-via/keyboards";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "src-tauri", "resources", "definitions");

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

async function resolveRef(ref) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${ref}`, {
    headers: { Accept: "application/vnd.github.sha", "User-Agent": "switchy-build" },
  });
  if (!res.ok) throw new Error(`could not resolve ${REPO}@${ref}: HTTP ${res.status}`);
  return (await res.text()).trim();
}

/** Downloads and unpacks the repository at `sha`; returns the checkout folder. */
async function download(sha) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "switchy-defs-"));
  const archive = path.join(tmp, "src.tar.gz");
  const res = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${sha}`);
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  execFileSync("tar", ["-xzf", "src.tar.gz"], { cwd: tmp });
  const dir = fs.readdirSync(tmp).find((n) => n !== "src.tar.gz");
  if (!dir) throw new Error("archive was empty");
  return path.join(tmp, dir);
}

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : e.name.endsWith(".json") ? [p] : [];
      })
    : [];

const toId = (v) => (typeof v === "string" ? parseInt(v, 16) : typeof v === "number" ? v : NaN);
const validId = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffff;

/** The fields src/lib/keyboard/definition.ts reads; null if the file isn't a usable definition. */
function slim(d) {
  if (!d || typeof d !== "object") return null;
  const vid = toId(d.vendorId);
  const pid = toId(d.productId);
  const { rows, cols } = d.matrix ?? {};
  if (!validId(vid) || !validId(pid) || !Number.isInteger(rows) || !Number.isInteger(cols)) return null;
  if (!Array.isArray(d.layouts?.keymap)) return null;
  const def = {
    name: d.name,
    vendorId: d.vendorId,
    productId: d.productId,
    matrix: { rows, cols },
    layouts: { keymap: d.layouts.keymap, ...(Array.isArray(d.layouts.labels) && { labels: d.layouts.labels }) },
    ...(Array.isArray(d.customKeycodes) && d.customKeycodes.length > 0 && { customKeycodes: d.customKeycodes }),
    ...(Array.isArray(d.menus) && d.menus.length > 0 && { menus: d.menus }),
  };
  return { key: ((vid << 16) | pid) >>> 0, def };
}

async function main() {
  let src = argValue("--src");
  let sha = argValue("--ref") ?? "master";
  if (src) {
    try {
      sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: src, encoding: "utf8" }).trim();
    } catch {
      sha = "unknown (local folder)";
    }
  } else {
    sha = await resolveRef(sha);
    console.log(`Downloading ${REPO}@${sha.slice(0, 12)}…`);
    src = await download(sha);
  }

  // Newer (v3) definitions win over older ones for the same keyboard.
  const found = new Map();
  let skipped = 0;
  let duplicates = 0;
  for (const folder of ["v3", "src"]) {
    for (const file of walk(path.join(src, folder))) {
      let parsed;
      try {
        parsed = slim(JSON.parse(fs.readFileSync(file, "utf8")));
      } catch {
        parsed = null;
      }
      if (!parsed) {
        skipped++;
        continue;
      }
      const prev = found.get(parsed.key);
      if (prev) {
        if (prev.folder === folder) duplicates++;
        continue;
      }
      found.set(parsed.key, { folder, def: parsed.def });
    }
  }
  if (found.size === 0) throw new Error(`no definitions found in ${src}`);

  const header = [
    `# Keyboard definitions from https://github.com/${REPO} (GPL-3.0), commit ${sha}`,
    "# Reduced to the fields Switchy uses by scripts/build-definitions.mjs. See NOTICE.md.",
  ];
  const lines = [...found]
    .sort(([a], [b]) => a - b)
    .map(([key, { def }]) => `${key.toString(16).padStart(8, "0")}\t${JSON.stringify(def)}`);
  const data = zlib.gzipSync([...header, ...lines].join("\n") + "\n", { level: 9 });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "definitions.tsv.gz"), data);
  fs.copyFileSync(path.join(src, "LICENSE"), path.join(OUT_DIR, "LICENSE"));
  fs.writeFileSync(
    path.join(OUT_DIR, "NOTICE.md"),
    `# Bundled keyboard definitions

\`definitions.tsv.gz\` holds ${found.size} keyboard definitions taken from
https://github.com/${REPO}, commit \`${sha}\`.

They are licensed under the GNU General Public License v3.0 (see \`LICENSE\`
in this folder) and are distributed with Switchy as a separate data file.
This license covers only this folder; Switchy's own code is MIT licensed.

Changes from the original: only the fields Switchy reads are kept (name,
vendorId, productId, matrix, layouts, customKeycodes, menus), and the files
are combined into one gzip-compressed file. The complete original source is
available at the commit above. To rebuild this folder:

    node scripts/build-definitions.mjs --ref ${sha}
`,
  );
  console.log(
    `Wrote ${found.size} definitions (${(data.length / 1024).toFixed(0)} KB) to ${path.relative(ROOT, OUT_DIR)}` +
      (skipped ? `; skipped ${skipped} unusable file(s)` : "") +
      (duplicates ? `; ignored ${duplicates} duplicate id(s)` : ""),
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
