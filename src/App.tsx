import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import * as keyboard from "@/lib/keyboard/protocol";
import { findDefinition } from "@/lib/keyboard/definition";
import { hasUnsavedLighting, resetLightingSession, revertAllLighting } from "@/lib/lighting/session";
import { Key, t } from "@/i18n";
import { IconProps, KeyboardIcon, LightbulbIcon, ZapIcon } from "@/components/icons";
import { Card, InDevelopmentBadge, Tab } from "@/components/ui";
import { AppHeader } from "@/app/AppHeader";
import { useStatus } from "@/app/useStatus";
import { DeviceList } from "@/features/devices/DeviceList";
import { GettingStarted } from "@/features/devices/GettingStarted";
import { useDevices } from "@/features/devices/useDevices";
import { KeymapTab } from "@/features/keymap/KeymapTab";
import { useKeymap } from "@/features/keymap/useKeymap";
import { LightingPanel } from "@/features/lighting/LightingPanel";
import { MacroEditor } from "@/features/macro/MacroEditor";
import { BackupControls } from "@/features/backup/BackupControls";
import { useBackup } from "@/features/backup/useBackup";

type TabId = "keymap" | "lighting" | "macro";

const TABS: { id: TabId; label: Key; icon: (p: IconProps) => React.ReactNode; inDevelopment?: boolean }[] = [
  { id: "keymap", label: "tab.keymap", icon: KeyboardIcon },
  { id: "lighting", label: "tab.lighting", icon: LightbulbIcon },
  // Macro editing is not ready yet: shown last, disabled, with a badge.
  { id: "macro", label: "tab.macro", icon: ZapIcon, inDevelopment: true },
];

function App() {
  const status = useStatus();
  const { run, setStatus, busy } = status;
  const [connected, setConnected] = useState<keyboard.DeviceInfo | null>(null);
  const [info, setInfo] = useState<keyboard.KeyboardInfo | null>(null);
  const [tab, setTab] = useState<TabId>("keymap");
  const km = useKeymap({ connected, info, run, setStatus });
  // Bumped after a restore so the Lighting tab re-reads the keyboard.
  const [lightingVersion, setLightingVersion] = useState(0);
  const backup = useBackup({ connected, info, km, run, setStatus, onRestored: () => setLightingVersion((v) => v + 1) });

  const forgetConnection = () => {
    setConnected(null);
    setInfo(null);
    km.reset();
  };

  const { devices, scanning, scanError, refresh } = useDevices({
    connected,
    // The keyboard is gone: drop the connection without talking to it
    // (nothing can be reverted on a keyboard that is no longer there).
    onUnplugged: (d) => {
      resetLightingSession();
      keyboard.disconnect().catch(() => undefined);
      forgetConnection();
      setStatus(() => t("status.unplugged", { name: d.productName }));
    },
  });

  // Lighting changes are temporary until saved: undo them when the app closes.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    try {
      getCurrentWindow()
        .onCloseRequested(async () => {
          if (hasUnsavedLighting()) await revertAllLighting();
        })
        .then((fn) => (unlisten = fn))
        .catch(() => undefined);
    } catch {
      // Not running inside Tauri.
    }
    return () => unlisten?.();
  }, []);

  const handleConnect = (d: keyboard.DeviceInfo) =>
    run(() => t("status.connecting", { name: d.productName }), async () => {
      await keyboard.connect(d.path);
      resetLightingSession();
      const protocol = await keyboard.getProtocolVersion();
      const layerCount = await keyboard.getLayerCount();
      let macroCount = 0;
      try {
        macroCount = await keyboard.getMacroCount();
      } catch {
        // keyboard without dynamic macros
      }
      const def = await findDefinition(d.vendorId, d.productId);
      setConnected(d);
      setInfo({ protocol, layerCount, macroCount });
      setTab("keymap");
      await km.open(def, layerCount);
      setStatus(
        () =>
          t("status.connected", { name: d.productName }) +
          (def ? (def.builtin ? t("status.builtinDefinition", { name: def.name }) : "") : t("status.needDefinition")) +
          (protocol < 12 ? t("status.oldProtocol") : ""),
      );
    });

  const handleDisconnect = () =>
    run(() => t("status.disconnecting"), async () => {
      await revertAllLighting();
      resetLightingSession();
      await keyboard.disconnect();
      forgetConnection();
      setStatus(() => t("status.disconnected"));
    });

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 p-6">
      <AppHeader statusText={status.text} busy={busy} isError={status.isError} />

      <DeviceList
        devices={devices}
        connected={connected}
        info={info}
        busy={busy}
        scanning={scanning}
        scanError={scanError}
        onRescan={refresh}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />

      {!connected && <GettingStarted />}

      {connected && info && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <nav className="flex gap-2.5">
              {TABS.map((tb) => (
                <Tab
                  key={tb.id}
                  active={tab === tb.id}
                  onClick={() => setTab(tb.id)}
                  disabled={tb.inDevelopment}
                  className="px-5 py-2 text-base"
                >
                  <tb.icon /> {t(tb.label)}
                  {tb.inDevelopment && <InDevelopmentBadge />}
                </Tab>
              ))}
            </nav>
            <BackupControls
              busy={busy}
              info={info}
              pending={backup.pending}
              onBackup={backup.backup}
              onRestore={backup.openRestore}
              onConfirm={backup.confirmRestore}
              onCancel={backup.cancelRestore}
            />
          </div>

          {tab === "keymap" && <KeymapTab km={km} busy={busy} />}

          {tab === "lighting" && (
            <Card>
              <LightingPanel key={lightingVersion} menus={km.definition?.menus ?? []} keys={km.keys} layer0={km.keymap?.[0] ?? null} onStatus={setStatus} />
            </Card>
          )}

          {tab === "macro" && (
            <Card>
              <MacroEditor count={info.macroCount} onStatus={setStatus} />
            </Card>
          )}
        </>
      )}
    </main>
  );
}

export default App;
