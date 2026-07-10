import type { Item } from "../types";

export const pad = (n: number) => String(n).padStart(2, "0");

export const keyOf = (y: number, m: number, d: number) =>
  `${y}-${pad(m + 1)}-${pad(d)}`;

export const todayKey = () => {
  const n = new Date();
  return keyOf(n.getFullYear(), n.getMonth(), n.getDate());
};

export const parseKey = (key: string): Date => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "HH:MM" -> "9:30 AM" (hour12) or "09:30" */
export function fmtTime(t: string, hour12: boolean): string {
  if (!t) return "";
  const [hh, mm] = t.split(":");
  let h = +hh;
  const mi = +mm;
  if (!hour12) return `${pad(h)}:${pad(mi)}`;
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${pad(mi)} ${ap}`;
}

/** "HH:MM" -> compact "9a" / "12:30p" (hour12) or "9:00" / "19:45" used inside chips */
export function shortTime(t: string, hour12 = true): string {
  if (!t) return "";
  const [hh, mm] = t.split(":");
  let h = +hh;
  const m = +mm;
  if (!hour12) return `${h}:${pad(m)}`;
  const ap = h >= 12 ? "p" : "a";
  h = h % 12 || 12;
  return m ? `${h}:${pad(m)}${ap}` : `${h}${ap}`;
}

/**
 * Expands items (including recurring ones) onto a map of dateKey -> items for
 * the window [first of month - 7d, end of month + 7d], widened to always
 * include today. Mirrors the reference implementation.
 */
export function expandByKey(
  items: Item[],
  y: number,
  m: number
): Record<string, Item[]> {
  const byKey: Record<string, Item[]> = {};
  const push = (k: string, it: Item) => {
    (byKey[k] = byKey[k] || []).push(it);
  };
  const now = new Date();
  let start = new Date(y, m, 1);
  start.setDate(start.getDate() - 7);
  let end = new Date(y, m + 1, 0);
  end.setDate(end.getDate() + 7);
  if (now < start) start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now > end) end = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const MS_DAY = 86400000;
  for (const it of items) {
    if (it.deleted) continue;
    const rep = it.repeat || "none";
    if (rep === "none") {
      push(it.date, it);
      continue;
    }
    const d0 = parseKey(it.date);
    const interval = Math.max(1, it.repeatInterval || 1);
    const until = it.repeatUntil ? parseKey(it.repeatUntil) : null;
    const last = until && until < end ? until : end;
    let remaining = it.repeatCount ?? Infinity;
    // With COUNT, occurrences before the window still consume the budget, so
    // scanning must start at the series start; otherwise the window is enough.
    const from = remaining !== Infinity || d0 > start ? new Date(d0) : new Date(start);
    // Anchor week for weekly INTERVAL math (start of d0's week, local).
    const weekAnchor = new Date(d0);
    weekAnchor.setDate(weekAnchor.getDate() - weekAnchor.getDay());
    for (let dt = new Date(from); dt <= last && remaining > 0; dt.setDate(dt.getDate() + 1)) {
      if (dt < d0) continue;
      let hit = false;
      if (rep === "daily") {
        hit = Math.round((+dt - +d0) / MS_DAY) % interval === 0;
      } else if (rep === "weekly") {
        const byday = it.repeatByDay?.length ? it.repeatByDay : [d0.getDay()];
        if (byday.includes(dt.getDay())) {
          const weeks = Math.floor(Math.round((+dt - +weekAnchor) / MS_DAY) / 7);
          hit = weeks % interval === 0;
        }
      } else if (rep === "monthly") {
        if (dt.getDate() === d0.getDate()) {
          const months =
            (dt.getFullYear() - d0.getFullYear()) * 12 + (dt.getMonth() - d0.getMonth());
          hit = months % interval === 0;
        }
      } else if (rep === "yearly") {
        hit =
          dt.getMonth() === d0.getMonth() &&
          dt.getDate() === d0.getDate() &&
          (dt.getFullYear() - d0.getFullYear()) % interval === 0;
      }
      if (hit) {
        remaining--;
        if (dt >= start) {
          const k = keyOf(dt.getFullYear(), dt.getMonth(), dt.getDate());
          push(k, { ...it, date: k });
        }
      }
    }
  }
  return byKey;
}

export const byTime = (p: Item, q: Item) =>
  (p.time || "99:99").localeCompare(q.time || "99:99");

/** Today-list ordering: unfinished first, timed before all-day, then by time. */
export function listSort(p: Item, q: Item): number {
  if (p.done !== q.done) return p.done ? 1 : -1;
  if (!!p.time !== !!q.time) return p.time ? -1 : 1;
  return (p.time || "").localeCompare(q.time || "");
}

/** "HH:MM" plus n minutes, clamped to the same day. */
export function addMinutes(t: string, n: number): string {
  const [h, m] = t.split(":").map(Number);
  const total = Math.min(h * 60 + m + n, 23 * 60 + 59);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
