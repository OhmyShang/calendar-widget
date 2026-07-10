import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Filter,
  FormState,
  Item,
  PersistedData,
  Settings,
  StyleId,
  SyncMeta,
  SyncStatus,
  ViewId,
} from "../types";
import { DEFAULT_SETTINGS } from "../types";
import { PAL } from "../lib/palette";
import { keyOf, todayKey } from "../lib/dates";
import {
  loadData,
  saveData,
  setAlwaysOnTop,
  setAutostart,
  resizeWindow,
  showMainWindow,
} from "../lib/tauri";

export interface UIState {
  y: number;
  m: number;
  sel: string;
  view: ViewId;
  open: boolean;
  ddOpen: boolean;
  filter: Filter;
  form: FormState | null;
  settingsOpen: boolean;
}

interface StoreValue {
  items: Item[];
  ui: UIState;
  settings: Settings;
  syncMeta: SyncMeta;
  syncStatus: SyncStatus;
  now: Date;
  setUI: (patch: Partial<UIState>) => void;
  patchForm: (patch: Partial<FormState>) => void;
  openBlankForm: (dateKey?: string) => void;
  openEditForm: (it: Item) => void;
  saveForm: () => void;
  deleteFormItem: () => void;
  toggleDone: (id: string) => void;
  removeItem: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setSyncMeta: (patch: Partial<SyncMeta>) => void;
  setSyncStatus: (s: SyncStatus) => void;
  /** replace items wholesale (used by the sync engine) */
  applySyncedItems: (items: Item[]) => void;
  shiftMonth: (dir: number) => void;
  nav: (dir: number) => void;
  goToday: () => void;
}

const Ctx = createContext<StoreValue | null>(null);

export const useStore = (): StoreValue => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside provider");
  return v;
};

/** Default window size (logical px) per style, including shadow padding. */
export const WINDOW_SIZES: Record<StyleId, [number, number]> = {
  "3a": [756, 656],
  "2a": [440, 700],
  "2b": [708, 506],
};

const blankForm = (): FormState => ({
  id: null,
  title: "",
  time: "",
  timeEnd: "",
  type: "event",
  color: Math.floor(Math.random() * PAL.length),
  repeat: "none",
  location: "",
  desc: "",
});

const SEED_ITEMS = (): Item[] => {
  const tk = todayKey();
  const t = Date.now();
  const mk = (p: Partial<Item>): Item => ({
    id: crypto.randomUUID(),
    date: tk,
    title: "",
    time: "",
    type: "event",
    done: false,
    color: 0,
    updatedAt: t,
    dirty: false,
    ...p,
  });
  return [
    mk({ title: "Design sync", time: "09:30", timeEnd: "10:00", type: "event", color: 3 }),
    mk({ title: "Lunch with Sara", time: "12:30", type: "event", color: 1 }),
    mk({ title: "Send invoice", type: "task", color: 2 }),
    mk({ title: "Review pull request", type: "task", done: true, color: 0 }),
    mk({ title: "Gym", time: "18:00", type: "event", color: 4 }),
  ];
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const n0 = new Date();
  const [loaded, setLoaded] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [syncMeta, setSyncMetaState] = useState<SyncMeta>({ connected: false });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("disconnected");
  const [now, setNow] = useState(new Date());
  const [ui, setUIState] = useState<UIState>({
    y: n0.getFullYear(),
    m: n0.getMonth(),
    sel: todayKey(),
    view: "month",
    open: true,
    ddOpen: false,
    filter: "all",
    form: null,
    settingsOpen: false,
  });

  // ---- hydrate ----
  useEffect(() => {
    (async () => {
      try {
        const data = await loadData();
        if (data) {
          setItems(data.items ?? []);
          const st = { ...DEFAULT_SETTINGS, ...data.settings };
          setSettings(st);
          setAlwaysOnTop(st.alwaysOnTop).catch(() => {});
          let sync = data.sync ?? { connected: false };
          if (sync.schemaV !== 2) {
            // v2: recurrence end dates + multi-calendar/-tasklist sync.
            // Clear all tokens so the next cycle does a full re-pull that
            // re-parses recurrence rules and prunes stale local events.
            sync = {
              ...sync,
              eventsSyncToken: undefined,
              calSyncTokens: undefined,
              tasksUpdatedMin: undefined,
              schemaV: 2,
            };
          }
          setSyncMetaState(sync);
          if (sync.connected) setSyncStatus("syncing");
        } else {
          setItems(SEED_ITEMS());
        }
      } catch (e) {
        console.error("load failed", e);
        setItems(SEED_ITEMS());
      } finally {
        setLoaded(true);
        showMainWindow().catch(() => {});
      }
    })();
  }, []);

  // ---- clock (drives header clock + reminder checks) ----
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  // ---- debounced persistence ----
  const persistRef = useRef<number | null>(null);
  const latest = useRef<PersistedData>({ items, settings, sync: syncMeta });
  latest.current = { items, settings, sync: syncMeta };
  useEffect(() => {
    if (!loaded) return;
    if (persistRef.current) window.clearTimeout(persistRef.current);
    persistRef.current = window.setTimeout(() => {
      saveData(latest.current).catch((e) => console.error("save failed", e));
    }, 400);
  }, [items, settings, syncMeta, loaded]);

  // Latest UI snapshot for callbacks that must read fresh state without
  // performing side effects inside a setState updater (StrictMode-safe).
  const uiRef = useRef(ui);
  uiRef.current = ui;

  const setUI = useCallback(
    (patch: Partial<UIState>) => setUIState((s) => ({ ...s, ...patch })),
    []
  );

  const patchForm = useCallback(
    (patch: Partial<FormState>) =>
      setUIState((s) =>
        s.form ? { ...s, form: { ...s.form, ...patch } } : s
      ),
    []
  );

  const openBlankForm = useCallback((dateKey?: string) => {
    setUIState((s) => ({
      ...s,
      ...(dateKey
        ? {
            sel: dateKey,
            y: +dateKey.slice(0, 4),
            m: +dateKey.slice(5, 7) - 1,
          }
        : {}),
      open: true,
      form: blankForm(),
    }));
  }, []);

  const openEditForm = useCallback((it: Item) => {
    setUIState((s) => ({
      ...s,
      sel: it.date,
      y: +it.date.slice(0, 4),
      m: +it.date.slice(5, 7) - 1,
      open: true,
      form: {
        id: it.id,
        title: it.title,
        time: it.time,
        timeEnd: it.timeEnd || "",
        type: it.type,
        color: it.color,
        repeat: it.repeat || "none",
        location: it.location || "",
        desc: it.desc || "",
      },
    }));
  }, []);

  const mutateItems = useCallback((fn: (l: Item[]) => Item[]) => {
    setItems((l) => fn(l));
  }, []);

  const saveForm = useCallback(() => {
    const { form: f, sel } = uiRef.current;
    if (!f || !f.title.trim()) return;
    const stamp = Date.now();
    mutateItems((l) => {
      if (f.id == null) {
        return l.concat([
          {
            id: crypto.randomUUID(),
            date: sel,
            title: f.title.trim(),
            time: f.time,
            timeEnd: f.time ? f.timeEnd || "" : "",
            type: f.type,
            done: false,
            color: f.color,
            repeat: f.repeat,
            location: f.location.trim(),
            desc: f.desc.trim(),
            updatedAt: stamp,
            dirty: true,
          },
        ]);
      }
      return l.map((x) =>
        x.id === f.id
          ? {
              ...x,
              date: sel,
              title: f.title.trim(),
              time: f.time,
              timeEnd: f.time ? f.timeEnd || "" : "",
              type: f.type,
              repeat: f.repeat,
              location: f.location.trim(),
              desc: f.desc.trim(),
              color: f.color,
              updatedAt: stamp,
              dirty: true,
            }
          : x
      );
    });
    setUIState((s) => ({ ...s, form: null }));
  }, [mutateItems]);

  const removeItem = useCallback(
    (id: string) => {
      mutateItems((l) =>
        l
          .map((x) =>
            x.id === id
              ? x.googleId
                ? { ...x, deleted: true, dirty: true, updatedAt: Date.now() }
                : null
              : x
          )
          .filter((x): x is Item => x !== null)
      );
    },
    [mutateItems]
  );

  const deleteFormItem = useCallback(() => {
    const id = uiRef.current.form?.id;
    if (id != null) removeItem(id);
    setUIState((s) => ({ ...s, form: null }));
  }, [removeItem]);

  const toggleDone = useCallback(
    (id: string) => {
      mutateItems((l) =>
        l.map((x) =>
          x.id === id
            ? { ...x, done: !x.done, updatedAt: Date.now(), dirty: true }
            : x
        )
      );
    },
    [mutateItems]
  );

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    if (patch.alwaysOnTop !== undefined)
      setAlwaysOnTop(patch.alwaysOnTop).catch(() => {});
    if (patch.autostart !== undefined)
      setAutostart(patch.autostart).catch(() => {});
    if (patch.style && patch.style !== settingsRef.current.style) {
      const [w, h] = WINDOW_SIZES[patch.style];
      resizeWindow(w, h).catch(() => {});
    }
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const setSyncMeta = useCallback(
    (patch: Partial<SyncMeta>) =>
      setSyncMetaState((s) => ({ ...s, ...patch })),
    []
  );

  const applySyncedItems = useCallback((next: Item[]) => {
    setItems(next);
  }, []);

  const shiftMonth = useCallback((dir: number) => {
    setUIState((s) => {
      let m = s.m + dir;
      let y = s.y;
      if (m < 0) { m = 11; y--; }
      if (m > 11) { m = 0; y++; }
      return { ...s, m, y };
    });
  }, []);

  /** ‹ › nav respecting the active view (month/week/day) — reference prettyNav. */
  const nav = useCallback((dir: number) => {
    setUIState((s) => {
      if (s.view === "month") {
        let m = s.m + dir;
        let y = s.y;
        if (m < 0) { m = 11; y--; }
        if (m > 11) { m = 0; y++; }
        return { ...s, m, y };
      }
      const [yy, mm, dd] = s.sel.split("-").map(Number);
      const dt = new Date(yy, mm - 1, dd + dir * (s.view === "week" ? 7 : 1));
      return {
        ...s,
        sel: keyOf(dt.getFullYear(), dt.getMonth(), dt.getDate()),
        y: dt.getFullYear(),
        m: dt.getMonth(),
      };
    });
  }, []);

  const goToday = useCallback(() => {
    const n = new Date();
    setUIState((s) => ({
      ...s,
      y: n.getFullYear(),
      m: n.getMonth(),
      sel: todayKey(),
    }));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      items,
      ui,
      settings,
      syncMeta,
      syncStatus,
      now,
      setUI,
      patchForm,
      openBlankForm,
      openEditForm,
      saveForm,
      deleteFormItem,
      toggleDone,
      removeItem,
      updateSettings,
      setSyncMeta,
      setSyncStatus,
      applySyncedItems,
      shiftMonth,
      nav,
      goToday,
    }),
    [items, ui, settings, syncMeta, syncStatus, now, setUI, patchForm,
     openBlankForm, openEditForm, saveForm, deleteFormItem, toggleDone,
     removeItem, updateSettings, setSyncMeta, applySyncedItems, shiftMonth,
     nav, goToday]
  );

  if (!loaded) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
