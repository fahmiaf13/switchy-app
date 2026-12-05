import { describe, expect, it } from "vitest";
import { releaseNotes } from "@/features/update/UpdateControl";

const body = `### ✨ New

- Add **bundled** keyboard definitions
- Backup and restore

### 🐛 Fixes

- Lighting not saved

**Full changelog:** https://github.com/fahmiaf13/switchy-app/compare/v0.1.0...v0.1.1

---

### Download

- **Windows**: \`Switchy_*_x64-setup.exe\``;

describe("releaseNotes (update dialog)", () => {
  it("shows the notes above --- as headings and lists", () => {
    expect(releaseNotes(body)).toEqual([
      { kind: "heading", text: "✨ New" },
      { kind: "list", items: ["Add bundled keyboard definitions", "Backup and restore"] },
      { kind: "heading", text: "🐛 Fixes" },
      { kind: "list", items: ["Lighting not saved"] },
    ]);
  });

  it("keeps plain text and handles empty bodies", () => {
    expect(releaseNotes("Small fixes and improvements.")).toEqual([{ kind: "text", text: "Small fixes and improvements." }]);
    expect(releaseNotes(undefined)).toEqual([]);
    expect(releaseNotes("---\nonly downloads")).toEqual([]);
  });
});
