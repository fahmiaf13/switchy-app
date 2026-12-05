import type { DeviceInfo, KeyboardInfo } from "@/lib/keyboard/protocol";
import { hex4 } from "@/lib/format";
import { AlertIcon, LoaderIcon, PlugIcon, RefreshIcon, UnplugIcon } from "@/components/icons";
import { Badge, Button, Card, CardTitle, Muted, cx } from "@/components/ui";
import { t } from "@/i18n";

interface Props {
  devices: DeviceInfo[];
  connected: DeviceInfo | null;
  info: KeyboardInfo | null;
  busy: boolean;
  /** A device scan is running. */
  scanning: boolean;
  /** Why the last scan failed, if it did. */
  scanError: string | null;
  onRescan: () => void;
  onConnect: (device: DeviceInfo) => void;
  onDisconnect: () => void;
}

/** The "Devices" card: compatible keyboards with Connect/Disconnect, and the scan result. */
export function DeviceList({ devices, connected, info, busy, scanning, scanError, onRescan, onConnect, onDisconnect }: Props) {
  return (
    <Card>
      <CardTitle
        aside={
          <Button onClick={onRescan} disabled={busy || scanning}>
            {scanning ? <LoaderIcon /> : <RefreshIcon />}
            {t("devices.rescan")}
          </Button>
        }
      >
        <span className="flex items-center gap-2.5">
          {t("devices.title")}
          {scanning ? (
            <Muted className="flex items-center gap-1.5 text-xs font-bold">
              <LoaderIcon />
              {t("devices.scanning")}
            </Muted>
          ) : (
            devices.length > 0 && <Badge>{t("devices.found", { n: devices.length })}</Badge>
          )}
        </span>
      </CardTitle>

      {scanError && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border-2 border-ink bg-tomato px-3 py-2 text-sm font-bold text-paper">
          <AlertIcon />
          {t("devices.scanFailed", { error: scanError })}
        </p>
      )}

      {devices.length === 0 && !scanning && (
        <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-ink/40 p-6 text-center">
          <strong className="text-sm font-black">{t("devices.none")}</strong>
          <Muted>{t("devices.empty")}</Muted>
        </div>
      )}

      <ul className="flex flex-col gap-2.5">
        {devices.map((d) => {
          const isOn = connected?.path === d.path;
          return (
            <li
              key={d.path}
              className={cx(
                "flex items-center justify-between gap-3 rounded-xl border-2 border-ink px-4 py-3 transition",
                isOn ? "bg-mustard/50 shadow-pop-sm" : "bg-white",
              )}
            >
              <div className="flex items-center gap-3">
                <span className={cx("size-3 rounded-full border-2 border-ink", isOn ? "bg-[#4ade80]" : "bg-cream-300")} />
                <div className="flex flex-col">
                  <strong className="font-black">{d.productName}</strong>
                  <Muted className="text-xs">
                    {d.manufacturer} · {hex4(d.vendorId)}:{hex4(d.productId)}
                  </Muted>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isOn && info && (
                  <div className="hidden gap-1.5 sm:flex">
                    <Badge>{t("devices.protocol", { n: info.protocol })}</Badge>
                    <Badge>{t("devices.layers", { n: info.layerCount })}</Badge>
                    <Badge>{t("devices.macros", { n: info.macroCount })}</Badge>
                  </div>
                )}
                {isOn ? (
                  <Button onClick={onDisconnect} disabled={busy}>
                    <UnplugIcon />
                    {t("devices.disconnect")}
                  </Button>
                ) : (
                  <Button variant="primary" onClick={() => onConnect(d)} disabled={busy || connected !== null}>
                    <PlugIcon />
                    {t("devices.connect")}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
