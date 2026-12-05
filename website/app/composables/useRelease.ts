export const REPO = "fahmiaf13/switchy-app";
export const REPO_URL = `https://github.com/${REPO}`;
export const RELEASES_URL = `${REPO_URL}/releases/latest`;

export type Os = "windows" | "macos" | "other";

export interface ReleaseAsset {
  os: "windows" | "macos";
  label: string;
  url: string;
}

interface GithubAsset {
  name: string;
  browser_download_url: string;
}

/** Installers of the latest published release, read from the GitHub API on the client. */
export function useRelease() {
  const version = useState<string | null>("release-version", () => null);
  const assets = useState<ReleaseAsset[]>("release-assets", () => []);
  const os = useState<Os>("os", () => "other");
  const loaded = useState("release-loaded", () => false);

  const load = async () => {
    const ua = navigator.userAgent;
    os.value = /Windows/i.test(ua) ? "windows" : /Mac OS X|Macintosh/i.test(ua) ? "macos" : "other";
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return; // no published release yet
      const data = (await res.json()) as { tag_name: string; assets: GithubAsset[] };
      version.value = data.tag_name.replace(/^v/, "");
      const pick = (re: RegExp) => data.assets.find((a) => re.test(a.name));
      const found: (ReleaseAsset | null)[] = [
        ((a) => (a ? { os: "windows" as const, label: "Windows (.exe)", url: a.browser_download_url } : null))(pick(/setup\.exe$/i) ?? pick(/\.exe$/i)),
        ((a) => (a ? { os: "windows" as const, label: "Windows (.msi)", url: a.browser_download_url } : null))(pick(/\.msi$/i)),
        ((a) => (a ? { os: "macos" as const, label: "macOS (.dmg)", url: a.browser_download_url } : null))(pick(/\.dmg$/i)),
      ];
      assets.value = found.filter((a): a is ReleaseAsset => a !== null);
    } catch {
      // Offline or rate-limited: the buttons fall back to the releases page.
    } finally {
      loaded.value = true;
    }
  };

  /** Main installer for the visitor's OS, if the release has one. */
  const primary = computed(() => assets.value.find((a) => a.os === os.value) ?? null);

  return { version, assets, os, loaded, primary, load };
}
