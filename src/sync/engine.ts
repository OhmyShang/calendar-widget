/**
 * Two-way sync engine: local items <-> Google Calendar (events, all readable
 * calendars) + Google Tasks (tasks, all lists). Incremental pulls via
 * per-calendar syncToken / updatedMin, last-write-wins conflict resolution,
 * and offline tolerance (dirty items form the queue and are retried on the
 * next cycle). Non-writable calendars (holidays, birthdays, …) sync read-only.
 */
import type { Item, Repeat, SyncMeta } from "../types";
import { logLine } from "../lib/tauri";
import { addMinutes, pad } from "../lib/dates";
import { fromGoogleColorId, nearestPal, toGoogleColorId } from "./colorMap";
import {
  DEFAULT_LIST, PRIMARY,
  deleteEvent, deleteTask, insertEvent, insertTask,
  listCalendars, listEvents, listTaskLists, listTasks,
  patchEvent, patchTask, type GEvent, type GTask,
} from "./googleApi";

const localTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

const status = (e: unknown): number | undefined =>
  (e as { status?: number } | null)?.status;

// ---------- RRULE mapping ----------

const BYDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Parses the parts of an RRULE we can represent onto an Item. */
function parseRRule(rrule: string): Pick<
  Item, "repeat" | "repeatUntil" | "repeatCount" | "repeatInterval" | "repeatByDay"
> {
  const parts: Record<string, string> = {};
  for (const kv of rrule.replace(/^RRULE:/, "").split(";")) {
    const [k, v] = kv.split("=");
    if (k && v) parts[k.toUpperCase()] = v;
  }
  let repeat: Repeat = "none";
  if (parts.FREQ === "DAILY") repeat = "daily";
  else if (parts.FREQ === "WEEKLY") repeat = "weekly";
  else if (parts.FREQ === "MONTHLY") repeat = "monthly";
  else if (parts.FREQ === "YEARLY") repeat = "yearly";

  const out: ReturnType<typeof parseRRule> = { repeat };
  if (parts.UNTIL) {
    // "20260115" or "20260115T235959Z" — the date part is close enough.
    const m = parts.UNTIL.match(/^(\d{4})(\d{2})(\d{2})/);
    if (m) out.repeatUntil = `${m[1]}-${m[2]}-${m[3]}`;
  }
  if (parts.COUNT) out.repeatCount = parseInt(parts.COUNT, 10) || undefined;
  if (parts.INTERVAL) {
    const n = parseInt(parts.INTERVAL, 10);
    if (n > 1) out.repeatInterval = n;
  }
  if (repeat === "weekly" && parts.BYDAY) {
    const days = parts.BYDAY.split(",")
      .map((d) => BYDAY_CODES.indexOf(d.replace(/^[+-]?\d+/, "")))
      .filter((d) => d >= 0);
    if (days.length) out.repeatByDay = days;
  }
  return out;
}

/** Rebuilds an RRULE from an Item so pushes don't destroy the recurrence. */
function buildRRule(it: Item): string[] {
  if (!it.repeat || it.repeat === "none") return [];
  let r = `RRULE:FREQ=${it.repeat.toUpperCase()}`;
  if (it.repeatInterval && it.repeatInterval > 1) r += `;INTERVAL=${it.repeatInterval}`;
  if (it.repeat === "weekly" && it.repeatByDay?.length)
    r += `;BYDAY=${it.repeatByDay.map((d) => BYDAY_CODES[d]).join(",")}`;
  if (it.repeatUntil) {
    const d = it.repeatUntil.replace(/-/g, "");
    // UNTIL must match DTSTART's value type: date for all-day, UTC datetime otherwise.
    r += `;UNTIL=${it.time ? `${d}T235959Z` : d}`;
  } else if (it.repeatCount) {
    r += `;COUNT=${it.repeatCount}`;
  }
  return [r];
}

// ---------- item mapping ----------

function nextDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function toGEvent(it: Item): GEvent {
  const ev: GEvent = {
    summary: it.title,
    description: it.desc || undefined,
    location: it.location || undefined,
    colorId: toGoogleColorId(it.color),
  };
  if (it.time) {
    const end = it.timeEnd || addMinutes(it.time, 60);
    ev.start = { dateTime: `${it.date}T${it.time}:00`, timeZone: localTZ };
    ev.end = { dateTime: `${it.date}T${end}:00`, timeZone: localTZ };
  } else {
    ev.start = { date: it.date };
    ev.end = { date: nextDay(it.date) };
  }
  ev.recurrence = buildRRule(it);
  return ev;
}

interface CalCtx {
  calendarId: string;
  readOnly: boolean;
  /** palette index derived from the calendar's color, for events w/o colorId */
  fallbackColor: number;
}

function fromGEvent(ev: GEvent, cal: CalCtx, prev?: Item): Item {
  const updated = ev.updated ? Date.parse(ev.updated) : Date.now();
  let date = "";
  let time = "";
  let timeEnd = "";
  if (ev.start?.date) {
    date = ev.start.date;
  } else if (ev.start?.dateTime) {
    const s = new Date(ev.start.dateTime);
    date = `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`;
    time = `${pad(s.getHours())}:${pad(s.getMinutes())}`;
    if (ev.end?.dateTime) {
      const e = new Date(ev.end.dateTime);
      timeEnd = `${pad(e.getHours())}:${pad(e.getMinutes())}`;
    }
  }
  const rrule = ev.recurrence?.find((r) => r.startsWith("RRULE:"));
  const rec = rrule ? parseRRule(rrule) : { repeat: "none" as Repeat };
  return {
    id: prev?.id ?? crypto.randomUUID(),
    date,
    title: ev.summary ?? "(no title)",
    time,
    timeEnd,
    type: "event",
    done: prev?.done ?? false,
    color: ev.colorId ? fromGoogleColorId(ev.colorId) : cal.fallbackColor,
    ...rec,
    location: ev.location ?? "",
    desc: ev.description ?? "",
    updatedAt: updated,
    googleId: ev.id,
    googleKind: "event",
    calendarId: cal.calendarId,
    readOnly: cal.readOnly || undefined,
    dirty: false,
  };
}

function toGTask(it: Item): GTask {
  return {
    title: it.title,
    notes: it.desc || undefined,
    status: it.done ? "completed" : "needsAction",
    due: `${it.date}T00:00:00.000Z`,
  };
}

function fromGTask(t: GTask, listId: string, prev?: Item): Item {
  return {
    id: prev?.id ?? crypto.randomUUID(),
    date: t.due ? t.due.slice(0, 10) : prev?.date ?? new Date().toISOString().slice(0, 10),
    title: t.title ?? "(no title)",
    time: prev?.time ?? "",
    type: "task",
    done: t.status === "completed",
    color: prev?.color ?? 2,
    repeat: prev?.repeat ?? "none",
    location: prev?.location ?? "",
    desc: t.notes ?? "",
    updatedAt: t.updated ? Date.parse(t.updated) : Date.now(),
    googleId: t.id,
    googleKind: "task",
    taskListId: listId,
    dirty: false,
  };
}

// ---------- engine ----------

export interface SyncDeps {
  getItems: () => Item[];
  getMeta: () => SyncMeta;
  apply: (items: Item[]) => void;
  setMeta: (patch: Partial<SyncMeta>) => void;
  setStatus: (s: "disconnected" | "syncing" | "synced" | "offline") => void;
}

let running = false;

/** Missing-scope fallback: a single pseudo calendar-list entry for primary. */
const PRIMARY_ONLY: CalCtx[] = [
  { calendarId: PRIMARY, readOnly: false, fallbackColor: 0 },
];

export async function runSync(deps: SyncDeps): Promise<void> {
  if (running) return;
  const meta = deps.getMeta();
  if (!meta.connected) {
    deps.setStatus("disconnected");
    return;
  }
  running = true;
  deps.setStatus("syncing");
  try {
    let items = [...deps.getItems()];

    // ----- push local changes -----
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.dirty) continue;
      if (it.readOnly) {
        // Can't write to this calendar; drop the local edit marker.
        items[i] = { ...it, dirty: false };
        continue;
      }
      const calId = it.calendarId ?? PRIMARY;
      const listId = it.taskListId ?? DEFAULT_LIST;
      if (it.deleted) {
        if (it.googleId) {
          try {
            if (it.googleKind === "task") await deleteTask(listId, it.googleId);
            else await deleteEvent(calId, it.googleId);
          } catch (e) {
            if (status(e) !== 404 && status(e) !== 410) throw e;
          }
        }
        items[i] = { ...it, dirty: false }; // removed below
        continue;
      }
      const wantKind = it.type;
      if (it.googleId && it.googleKind && it.googleKind !== wantKind) {
        // type flipped event<->task: delete the old remote object
        try {
          if (it.googleKind === "task") await deleteTask(listId, it.googleId);
          else await deleteEvent(calId, it.googleId);
        } catch (e) {
          if (status(e) !== 404 && status(e) !== 410) throw e;
        }
        items[i] = { ...it, googleId: undefined, googleKind: undefined };
      }
      const cur = items[i];
      try {
        if (cur.type === "event") {
          const evCal = cur.googleId ? (cur.calendarId ?? PRIMARY) : PRIMARY;
          const remote = cur.googleId
            ? await patchEvent(evCal, cur.googleId, toGEvent(cur))
            : await insertEvent(evCal, toGEvent(cur));
          items[i] = {
            ...cur, googleId: remote.id, googleKind: "event",
            calendarId: evCal, dirty: false,
          };
        } else {
          const tList = cur.googleId ? (cur.taskListId ?? DEFAULT_LIST) : DEFAULT_LIST;
          const remote = cur.googleId
            ? await patchTask(tList, cur.googleId, toGTask(cur))
            : await insertTask(tList, toGTask(cur));
          items[i] = {
            ...cur, googleId: remote.id, googleKind: "task",
            taskListId: tList, dirty: false,
          };
        }
      } catch (e) {
        if (status(e) === 404) {
          // remote object vanished; recreate on next cycle
          items[i] = { ...cur, googleId: undefined, googleKind: undefined };
        } else throw e;
      }
    }
    items = items.filter((it) => !it.deleted);

    // ----- discover calendars -----
    let cals: CalCtx[];
    try {
      cals = (await listCalendars())
        .filter((c) => c.id && !c.deleted && c.accessRole !== "freeBusyReader")
        .map((c) => ({
          calendarId: c.primary ? PRIMARY : c.id!,
          readOnly: c.accessRole !== "owner" && c.accessRole !== "writer",
          fallbackColor: c.backgroundColor ? nearestPal(c.backgroundColor) : 0,
        }));
      if (!cals.some((c) => c.calendarId === PRIMARY)) cals.unshift(...PRIMARY_ONLY);
    } catch (e) {
      if (status(e) === 403) {
        logLine("sync: no calendar-list scope — syncing primary only. " +
          "Disconnect & reconnect Google to grant access to all calendars.");
        cals = PRIMARY_ONLY;
      } else throw e;
    }

    // ----- pull events per calendar -----
    const calTokens: Record<string, string> = { ...(meta.calSyncTokens ?? {}) };
    for (const cal of cals) {
      // Note: the legacy single-calendar eventsSyncToken is deliberately NOT
      // reused — a full re-pull re-parses recurrence rules and prunes stale
      // local copies (the pre-v2 data lost UNTIL/COUNT).
      const syncToken = calTokens[cal.calendarId];
      const fullPull = !syncToken;
      const seen = new Set<string>();
      let pageToken: string | undefined;
      try {
        for (;;) {
          const page = await listEvents(cal.calendarId,
            syncToken
              ? { syncToken, pageToken }
              : {
                  // first pull: 1 year back + all future (timeMin has no upper bound)
                  timeMin: new Date(Date.now() - 365 * 86400000).toISOString(),
                  pageToken,
                }
          );
          for (const ev of page.items ?? []) {
            if (!ev.id) continue;
            // Skip modified instances of recurring events (exceptions).
            if (ev.recurringEventId) continue;
            const idx = items.findIndex(
              (x) => x.googleKind === "event" && x.googleId === ev.id &&
                (x.calendarId ?? PRIMARY) === cal.calendarId
            );
            if (ev.status === "cancelled") {
              if (idx >= 0 && !items[idx].dirty) items.splice(idx, 1);
              continue;
            }
            seen.add(ev.id);
            if (idx < 0) {
              if (!ev.start) continue;
              items.push(fromGEvent(ev, cal));
            } else {
              const local = items[idx];
              const remoteUpdated = ev.updated ? Date.parse(ev.updated) : 0;
              // last-write-wins: keep local edit if it is newer & unpushed
              if (local.dirty && local.updatedAt >= remoteUpdated) continue;
              items[idx] = fromGEvent(ev, cal, local);
            }
          }
          if (page.nextPageToken) {
            pageToken = page.nextPageToken;
            continue;
          }
          if (page.nextSyncToken) calTokens[cal.calendarId] = page.nextSyncToken;
          break;
        }
        if (fullPull) {
          // A full pull is authoritative for its window: drop local copies of
          // this calendar's events that no longer exist remotely.
          items = items.filter(
            (x) =>
              x.googleKind !== "event" ||
              (x.calendarId ?? PRIMARY) !== cal.calendarId ||
              x.dirty ||
              (x.googleId != null && seen.has(x.googleId))
          );
        }
      } catch (e) {
        if (status(e) === 410) {
          // token expired — full resync of this calendar next cycle
          delete calTokens[cal.calendarId];
        } else throw e;
      }
    }
    deps.setMeta({ calSyncTokens: calTokens, eventsSyncToken: undefined });

    // ----- pull tasks per list -----
    // First pull: no updatedMin -> every task (any due date, past or future).
    // Afterwards: incremental by last pull time.
    const updatedMin = meta.tasksUpdatedMin;
    const pullStart = new Date().toISOString();
    let lists = [{ id: DEFAULT_LIST }];
    try {
      const remote = await listTaskLists();
      if (remote.length) lists = remote.filter((l) => l.id) as { id: string }[];
    } catch (e) {
      logLine(`sync: task-list discovery failed (${status(e) ?? e}), using default list`);
    }
    for (const list of lists) {
      let tPage: string | undefined;
      for (;;) {
        const page = await listTasks(list.id, { updatedMin, pageToken: tPage });
        for (const t of page.items ?? []) {
          if (!t.id) continue;
          const idx = items.findIndex(
            (x) => x.googleKind === "task" && x.googleId === t.id
          );
          if (t.deleted) {
            if (idx >= 0 && !items[idx].dirty) items.splice(idx, 1);
            continue;
          }
          if (idx < 0) {
            items.push(fromGTask(t, list.id));
          } else {
            const local = items[idx];
            const remoteUpdated = t.updated ? Date.parse(t.updated) : 0;
            if (local.dirty && local.updatedAt >= remoteUpdated) continue;
            items[idx] = fromGTask(t, list.id, local);
          }
        }
        if (page.nextPageToken) {
          tPage = page.nextPageToken;
          continue;
        }
        break;
      }
    }
    deps.setMeta({ tasksUpdatedMin: pullStart });

    deps.apply(items);
    deps.setStatus("synced");
  } catch (e) {
    console.warn("sync failed", e);
    const msg = String(e);
    logLine(`sync failed: ${msg}`);
    if (msg.includes("not connected") || msg.includes("missing client id")) {
      deps.setStatus("disconnected");
    } else {
      deps.setStatus("offline");
    }
  } finally {
    running = false;
  }
}
