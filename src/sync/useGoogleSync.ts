import { useEffect, useRef } from "react";
import { useStore } from "../state/store";
import { getAccessToken } from "./googleAuth";
import { runSync } from "./engine";
import { effectiveClientId, effectiveClientSecret } from "./config";

/**
 * Wires the sync engine into the store: a cycle every 60s, plus a debounced
 * cycle 3s after any local edit.
 */
export function useGoogleSync(): void {
  const store = useStore();
  const ref = useRef(store);
  ref.current = store;

  useEffect(() => {
    const cycle = () => {
      const s = ref.current;
      if (!s.syncMeta.connected) return;
      // Prime the token cache with the client id, then sync.
      getAccessToken(effectiveClientId(s.settings), effectiveClientSecret(s.settings))
        .then(() =>
          runSync({
            getItems: () => ref.current.items,
            getMeta: () => ref.current.syncMeta,
            apply: (items) => ref.current.applySyncedItems(items),
            setMeta: (p) => ref.current.setSyncMeta(p),
            setStatus: (st) => ref.current.setSyncStatus(st),
          })
        )
        .catch(() => ref.current.setSyncStatus(
          navigator.onLine === false ? "offline" : "disconnected"
        ));
    };
    cycle();
    const t = setInterval(cycle, 60000);
    return () => clearInterval(t);
  }, []);

  // Debounced push after local edits.
  const editTimer = useRef<number | null>(null);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (!store.syncMeta.connected) return;
    if (!store.items.some((i) => i.dirty)) return;
    if (editTimer.current) window.clearTimeout(editTimer.current);
    editTimer.current = window.setTimeout(() => {
      runSync({
        getItems: () => ref.current.items,
        getMeta: () => ref.current.syncMeta,
        apply: (items) => ref.current.applySyncedItems(items),
        setMeta: (p) => ref.current.setSyncMeta(p),
        setStatus: (st) => ref.current.setSyncStatus(st),
      }).catch(() => {});
    }, 3000);
  }, [store.items, store.syncMeta.connected]);
}
