/**
 * Fills the download buttons from the latest published GitHub release:
 * the installer for the visitor's OS, and the version line. Without a release
 * (or offline) the buttons keep linking to the releases page.
 */
const REPO = "fahmiaf13/switchy-app";

type Os = "windows" | "macos";
interface Asset {
  name: string;
  browser_download_url: string;
}

// Literal class names so Tailwind generates them.
const OS_ICON: Record<Os, string> = {
  windows: "icon-[ph--windows-logo-bold]",
  macos: "icon-[ph--apple-logo-bold]",
};

function detectOs(): Os | null {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X|Macintosh/i.test(ua)) return "macos";
  return null;
}

async function main() {
  const info = document.querySelector<HTMLElement>("[data-release-info]");
  let release: { tag_name: string; assets: Asset[] } | null = null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (res.ok) release = await res.json();
  } catch {
    // offline or rate-limited
  }

  if (!release) {
    if (info) info.textContent = info.dataset.noRelease ?? "";
    return;
  }

  const version = release.tag_name.replace(/^v/, "");
  if (info) {
    info.textContent = (info.dataset.version ?? "").replace("{v}", version);
    info.hidden = false;
  }

  const os = detectOs();
  const pick = (re: RegExp) => release!.assets.find((a) => re.test(a.name));
  const asset = os === "windows" ? (pick(/setup\.exe$/i) ?? pick(/\.msi$/i)) : os === "macos" ? pick(/\.dmg$/i) : undefined;
  if (!os || !asset) return;

  document.querySelectorAll<HTMLAnchorElement>("a[data-download]").forEach((a) => {
    a.href = asset.browser_download_url;
    a.removeAttribute("target");
    const text = a.querySelector<HTMLElement>("[data-download-text]");
    if (text) text.textContent = (a.dataset.osLabel ?? "").replace("{os}", os === "windows" ? "Windows" : "macOS");
    const icon = a.querySelector<HTMLElement>("[data-download-icon]");
    if (icon) icon.className = `${OS_ICON[os]} size-6`;
  });
}

void main();
