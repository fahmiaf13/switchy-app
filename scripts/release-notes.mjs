// Writes release notes (Markdown) from the commit messages since the previous
// version tag, grouped by Conventional Commit type:
//
//   node scripts/release-notes.mjs v0.2.0     notes for tag v0.2.0
//   node scripts/release-notes.mjs            notes for HEAD since the last tag
//
// Used by .github/workflows/release.yml for the release description, which the
// app's update dialog also shows (everything above the "---" line).
import { execFileSync } from "node:child_process";

const REPO_URL = "https://github.com/fahmiaf13/switchy-app";

/** Shown to users, so only user-facing types get a section; the rest is left out. */
const SECTIONS = [
  { types: ["feat"], title: "✨ New" },
  { types: ["fix"], title: "🐛 Fixes" },
  { types: ["perf"], title: "⚡ Improvements" },
  { types: [null], title: "Other changes" }, // messages without a type
];
const HIDDEN = new Set(["chore", "ci", "build", "test", "docs", "refactor", "style"]);

const git = (...args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};

const arg = process.argv[2];
const isTag = (ref) => ref && git("rev-parse", "-q", "--verify", `refs/tags/${ref}`) !== "";
const target = isTag(arg) ? arg : "HEAD";
// The newest version tag before the target (none for the very first release).
const previous = git("describe", "--tags", "--abbrev=0", "--match", "v*", `${target}^`);

const range = previous ? `${previous}..${target}` : target;
// Commits that only touch the website are not app changes: leave them out.
const subjects = git("log", "--no-merges", "--pretty=format:%s", range, "--", ".", ":(exclude)website")
  .split("\n")
  .filter(Boolean);

const groups = new Map(SECTIONS.map((s) => [s, []]));
for (const subject of subjects) {
  const m = /^(\w+)(?:\([^)]*\))?!?:\s*(.+)$/.exec(subject);
  const type = m ? m[1].toLowerCase() : null;
  const text = (m ? m[2] : subject).trim();
  if (type && HIDDEN.has(type)) continue;
  const section = SECTIONS.find((s) => s.types.includes(type)) ?? SECTIONS.at(-1);
  groups.get(section).push(text.charAt(0).toUpperCase() + text.slice(1));
}

const parts = [];
for (const [section, items] of groups) {
  if (items.length) parts.push(`### ${section.title}\n\n${items.map((i) => `- ${i}`).join("\n")}`);
}
if (!parts.length) parts.push("Small fixes and improvements.");
if (previous) parts.push(`**Full changelog:** ${REPO_URL}/compare/${previous}...${target === "HEAD" ? "main" : target}`);

process.stdout.write(parts.join("\n\n") + "\n");
