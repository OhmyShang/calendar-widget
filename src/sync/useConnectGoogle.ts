import { useRef, useState } from "react";
import { logLine } from "../lib/tauri";
import { useStore } from "../state/store";
import { connect } from "./googleAuth";
import { runSync } from "./engine";
import { effectiveClientId, effectiveClientSecret } from "./config";

/**
 * One-click Google sign-in: opens the browser consent screen, stores the
 * refresh token, and kicks off an immediate full sync. Subsequent launches
 * reconnect automatically from the keychain — no re-login needed.
 */
export function useConnectGoogle() {
  const store = useStore();
  const ref = useRef(store);
  ref.current = store;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connectNow = async () => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const email = await connect(
        effectiveClientId(ref.current.settings),
        effectiveClientSecret(ref.current.settings)
      );
      ref.current.setSyncMeta({ connected: true, email });
      ref.current.setSyncStatus("syncing");
      await runSync({
        getItems: () => ref.current.items,
        getMeta: () => ref.current.syncMeta,
        apply: (items) => ref.current.applySyncedItems(items),
        setMeta: (p) => ref.current.setSyncMeta(p),
        setStatus: (st) => ref.current.setSyncStatus(st),
      });
    } catch (e) {
      const msg = String(e instanceof Error ? e.message : e);
      logLine(`connect failed: ${msg}`);
      setError(msg);
      ref.current.setSyncStatus("disconnected");
    } finally {
      setBusy(false);
    }
  };

  return { connectNow, busy, error };
}
