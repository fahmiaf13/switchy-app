import { useEffect, useRef, useState } from "react";
import * as keyboard from "@/lib/keyboard/protocol";
import { t } from "@/i18n";
import type { Run, SetStatus } from "@/app/useStatus";

const POLL_MS = 1500;

const samePaths = (a: keyboard.DeviceInfo[], b: keyboard.DeviceInfo[]) =>
  a.length === b.length && a.every((d, i) => d.path === b[i].path);

interface Options {
  run: Run;
  setStatus: SetStatus;
  /** The keyboard currently connected, if any. */
  connected: keyboard.DeviceInfo | null;
  /** Called once when the connected keyboard disappears from the list. */
  onUnplugged: (device: keyboard.DeviceInfo) => void;
}

/** The list of compatible keyboards, refreshed on demand and kept up to date while plugging in and out. */
export function useDevices({ run, setStatus, connected, onUnplugged }: Options) {
  const [devices, setDevices] = useState<keyboard.DeviceInfo[]>([]);

  const refresh = () =>
    run(() => t("status.scanning"), async () => {
      const list = await keyboard.listDevices();
      setDevices(list);
      setStatus(() => (list.length ? t("status.found", { n: list.length }) : t("status.noneFound")));
    });

  useEffect(() => {
    refresh();
  }, []);

  // The protocol has no hotplug events, so poll the device list (a cheap local enumeration).
  const connectedRef = useRef(connected);
  connectedRef.current = connected;
  const onUnpluggedRef = useRef(onUnplugged);
  onUnpluggedRef.current = onUnplugged;
  useEffect(() => {
    const id = setInterval(async () => {
      let list: keyboard.DeviceInfo[];
      try {
        list = await keyboard.listDevices();
      } catch {
        return;
      }
      setDevices((prev) => (samePaths(prev, list) ? prev : list));
      const current = connectedRef.current;
      if (current && !list.some((d) => d.path === current.path)) {
        connectedRef.current = null; // report it only once
        onUnpluggedRef.current(current);
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, []);

  return { devices, refresh };
}
