import { useEffect, useRef, useState } from "react";
import type { Theme } from "../lib/palette";
import { expandByKey, fmtTime, todayKey } from "../lib/dates";
import { notify } from "../lib/tauri";
import { useStore } from "../state/store";

/**
 * Reminder banner: 10 minutes before a timed event shows title + "in N min"
 * with Snooze 5m / Dismiss, and fires a native Windows notification once.
 */
export function NotifBanner({ t }: { t: Theme }) {
  const { items, now, settings } = useStore();
  const [muted, setMuted] = useState<Record<string, number>>({});
  const fired = useRef<Set<string>>(new Set());

  const tk = todayKey();
  const byKey = expandByKey(items, now.getFullYear(), now.getMonth());

  let alert: { title: string; time: string; evMs: number; mKey: string } | null = null;
  for (const it of byKey[tk] || []) {
    if (!it.time || it.done) continue;
    const [h, m] = it.time.split(":").map(Number);
    const evMs = new Date(
      now.getFullYear(), now.getMonth(), now.getDate(), h, m
    ).getTime();
    const diff = evMs - Date.now();
    const mKey = it.id + "@" + tk;
    if (
      diff <= 10 * 60000 &&
      diff > -60000 &&
      (!muted[mKey] || Date.now() >= muted[mKey])
    ) {
      alert = { title: it.title, time: it.time, evMs, mKey };
      break;
    }
  }

  useEffect(() => {
    if (!alert) return;
    if (fired.current.has(alert.mKey)) return;
    fired.current.add(alert.mKey);
    const mins = Math.max(1, Math.round((alert.evMs - Date.now()) / 60000));
    notify(
      alert.title,
      alert.evMs > Date.now()
        ? `in ${mins} min · ${fmtTime(alert.time, settings.hour12)}`
        : `now · ${fmtTime(alert.time, settings.hour12)}`
    ).catch(() => {});
  }, [alert?.mKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!alert) return null;
  const { mKey } = alert;
  const timeLabel =
    alert.evMs > Date.now()
      ? `in ${Math.max(1, Math.round((alert.evMs - Date.now()) / 60000))} min · ${fmtTime(alert.time, settings.hour12)}`
      : `now · ${fmtTime(alert.time, settings.hour12)}`;

  return (
    <div style={{
      position: "absolute", top: 12, left: "50%",
      transform: "translateX(-50%)", zIndex: 15,
      display: "flex", alignItems: "center", gap: 12,
      background: t.fg, color: t.bg, borderRadius: 14, padding: "10px 14px",
      boxShadow: "0 10px 28px rgba(30,18,8,0.35)", maxWidth: "88%",
    }}>
      <div style={{
        width: 8, height: 8, borderRadius: "50%",
        background: t.acc, flex: "none",
      }} />
      <div style={{ minWidth: 0 }}>
        <div style={{
          fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap",
          overflow: "hidden", textOverflow: "ellipsis",
        }}>{alert.title}</div>
        <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.7 }}>{timeLabel}</div>
      </div>
      <div style={{ display: "flex", gap: 6, flex: "none" }}>
        <button
          onClick={() => {
            fired.current.delete(mKey);
            setMuted((mu) => ({ ...mu, [mKey]: Date.now() + 5 * 60000 }));
          }}
          style={{
            border: "none", background: "rgba(255,255,255,0.18)",
            color: "inherit", fontSize: 10.5, fontWeight: 800,
            fontFamily: "inherit", padding: "6px 10px", borderRadius: 9,
            cursor: "pointer",
          }}
        >Snooze 5m</button>
        <button
          onClick={() => setMuted((mu) => ({ ...mu, [mKey]: Infinity }))}
          style={{
            border: "none", background: t.acc, color: "#fff",
            fontSize: 10.5, fontWeight: 800, fontFamily: "inherit",
            padding: "6px 10px", borderRadius: 9, cursor: "pointer",
          }}
        >Dismiss</button>
      </div>
    </div>
  );
}
