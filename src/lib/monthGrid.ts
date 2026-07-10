import type { Item } from "../types";
import { byTime, keyOf, parseKey, todayKey } from "./dates";

export interface CellInfo {
  d: number;
  key: string;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  items: Item[];
}

/** Builds the month grid (5–6 rows of 7) with per-day sorted items. */
export function monthCells(
  byKey: Record<string, Item[]>,
  y: number,
  m: number,
  sel: string,
  weekStart: "sun" | "mon"
): CellInfo[] {
  const tk = todayKey();
  const first = new Date(y, m, 1);
  let lead = first.getDay();
  if (weekStart === "mon") lead = (lead + 6) % 7;
  const daysIn = new Date(y, m + 1, 0).getDate();
  const daysPrev = new Date(y, m, 0).getDate();
  const rows = Math.ceil((lead + daysIn) / 7);
  const cells: CellInfo[] = [];
  for (let i = 0; i < rows * 7; i++) {
    const dn = i - lead + 1;
    let yy = y, mm = m, d = dn, inMonth = true;
    if (dn < 1) {
      mm = m - 1; d = daysPrev + dn; inMonth = false;
      if (mm < 0) { mm = 11; yy--; }
    } else if (dn > daysIn) {
      mm = m + 1; d = dn - daysIn; inMonth = false;
      if (mm > 11) { mm = 0; yy++; }
    }
    const key = keyOf(yy, mm, d);
    cells.push({
      d,
      key,
      inMonth,
      today: key === tk,
      selected: key === sel,
      items: (byKey[key] || []).slice().sort(byTime),
    });
  }
  return cells;
}

export interface WeekDayInfo {
  key: string;
  d: number;
  dow: string;
  today: boolean;
  items: Item[];
}

const DOWS_SUN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** The 7 days of the week containing `sel`. */
export function weekDays(
  byKey: Record<string, Item[]>,
  sel: string,
  weekStart: "sun" | "mon"
): WeekDayInfo[] {
  const tk = todayKey();
  const selDate = parseKey(sel);
  const offset =
    weekStart === "mon"
      ? (selDate.getDay() + 6) % 7
      : selDate.getDay();
  const start = new Date(selDate);
  start.setDate(selDate.getDate() - offset);
  const out: WeekDayInfo[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    const key = keyOf(dt.getFullYear(), dt.getMonth(), dt.getDate());
    out.push({
      key,
      d: dt.getDate(),
      dow: DOWS_SUN[dt.getDay()],
      today: key === tk,
      items: (byKey[key] || []).slice().sort(byTime),
    });
  }
  return out;
}

export function dowLetters(weekStart: "sun" | "mon"): string[] {
  return weekStart === "sun"
    ? ["S", "M", "T", "W", "T", "F", "S"]
    : ["M", "T", "W", "T", "F", "S", "S"];
}

export function dowNames(weekStart: "sun" | "mon"): string[] {
  return weekStart === "sun"
    ? DOWS_SUN
    : [...DOWS_SUN.slice(1), DOWS_SUN[0]];
}
