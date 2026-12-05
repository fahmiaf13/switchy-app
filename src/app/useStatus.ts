import { useState } from "react";
import { Message, renderMessage } from "@/i18n";
import { errorMessage } from "@/lib/format";

/** Runs a keyboard action while showing `label`, and turns errors into an "Error: …" status. */
export type Run = (label: Message, fn: () => Promise<void>) => Promise<void>;
export type SetStatus = (message: Message) => void;

/** The status message in the header and the "busy" flag while an action runs. */
export function useStatus() {
  // Stored as a Message (not a finished string) so it re-translates on language change.
  const [status, setStatusState] = useState<{ message: Message } | null>(null);
  const [busy, setBusy] = useState(false);

  const setStatus: SetStatus = (message) => setStatusState({ message });

  const run: Run = async (label, fn) => {
    setBusy(true);
    setStatus(label);
    try {
      await fn();
    } catch (e) {
      setStatus(`Error: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  // Rendered on every render, so a language switch re-translates the current message.
  const text = status ? renderMessage(status.message) : "";
  return { text, isError: text.startsWith("Error"), busy, setStatus, run };
}
