// Copies the version from package.json (the single source of truth) into
// src-tauri/Cargo.toml and Cargo.lock. Runs automatically during
// `pnpm version <patch|minor|major>` (the "version" script in package.json);
// tauri.conf.json reads the version from package.json by itself.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

function replaceOnce(file, pattern, replacement) {
  const url = new URL(file, root);
  const text = readFileSync(url, "utf8");
  if (!pattern.test(text)) throw new Error(`No version found in ${file}`);
  const next = text.replace(pattern, replacement);
  if (next !== text) writeFileSync(url, next);
}

// The first `version = "..."` in Cargo.toml is the one under [package].
replaceOnce("src-tauri/Cargo.toml", /^version = "[^"]*"/m, `version = "${version}"`);
// The app's own entry in Cargo.lock.
replaceOnce("src-tauri/Cargo.lock", /(name = "switchy"\r?\nversion = )"[^"]*"/, `$1"${version}"`);

console.log(`Version ${version} synced to Cargo.toml and Cargo.lock`);
