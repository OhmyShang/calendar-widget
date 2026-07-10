/** Thin typed wrappers over the Google Calendar + Tasks REST APIs. */
import { httpFetch } from "../lib/tauri";
import { getAccessToken } from "./googleAuth";

const CAL_BASE = "https://www.googleapis.com/calendar/v3";
const TASKS = "https://www.googleapis.com/tasks/v1";

export const PRIMARY = "primary";

const calUrl = (calId: string) =>
  `${CAL_BASE}/calendars/${encodeURIComponent(calId)}/events`;

export interface GEventTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

export interface GEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  colorId?: string;
  start?: GEventTime;
  end?: GEventTime;
  recurrence?: string[];
  recurringEventId?: string;
  updated?: string;
}

export interface GCalendar {
  id?: string;
  summary?: string;
  primary?: boolean;
  backgroundColor?: string;
  /** "owner" | "writer" | "reader" | "freeBusyReader" */
  accessRole?: string;
  selected?: boolean;
  deleted?: boolean;
}

export interface GTaskList {
  id?: string;
  title?: string;
}

export interface GTask {
  id?: string;
  title?: string;
  notes?: string;
  status?: "needsAction" | "completed";
  due?: string;
  updated?: string;
  deleted?: boolean;
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const r = await httpFetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (r.status === 204) return undefined as T;
  if (!r.ok) {
    const err = new Error(`google api ${r.status}: ${await r.text()}`);
    (err as Error & { status?: number }).status = r.status;
    throw err;
  }
  return (await r.json()) as T;
}

// ---------- Calendar list ----------

export interface CalendarsPage {
  items?: GCalendar[];
  nextPageToken?: string;
}

/** All calendars the account can read (needs calendar.readonly scope). */
export async function listCalendars(): Promise<GCalendar[]> {
  const out: GCalendar[] = [];
  let pageToken: string | undefined;
  for (;;) {
    const q = new URLSearchParams({ maxResults: "250", showHidden: "false" });
    if (pageToken) q.set("pageToken", pageToken);
    const page = await call<CalendarsPage>(`${CAL_BASE}/users/me/calendarList?${q}`);
    out.push(...(page.items ?? []));
    if (!page.nextPageToken) return out;
    pageToken = page.nextPageToken;
  }
}

// ---------- Calendar events ----------

export interface EventsPage {
  items?: GEvent[];
  nextPageToken?: string;
  nextSyncToken?: string;
}

export async function listEvents(calId: string, opts: {
  syncToken?: string;
  timeMin?: string;
  pageToken?: string;
}): Promise<EventsPage> {
  const q = new URLSearchParams({ maxResults: "250", singleEvents: "false" });
  if (opts.syncToken) q.set("syncToken", opts.syncToken);
  else if (opts.timeMin) q.set("timeMin", opts.timeMin);
  if (opts.pageToken) q.set("pageToken", opts.pageToken);
  return call<EventsPage>(`${calUrl(calId)}?${q}`);
}

export const insertEvent = (calId: string, ev: GEvent) =>
  call<GEvent>(calUrl(calId), { method: "POST", body: JSON.stringify(ev) });

export const patchEvent = (calId: string, id: string, ev: GEvent) =>
  call<GEvent>(`${calUrl(calId)}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(ev),
  });

export const deleteEvent = (calId: string, id: string) =>
  call<void>(`${calUrl(calId)}/${encodeURIComponent(id)}`, { method: "DELETE" });

// ---------- Tasks ----------

export const DEFAULT_LIST = "@default";

export interface TaskListsPage {
  items?: GTaskList[];
  nextPageToken?: string;
}

export async function listTaskLists(): Promise<GTaskList[]> {
  const out: GTaskList[] = [];
  let pageToken: string | undefined;
  for (;;) {
    const q = new URLSearchParams({ maxResults: "100" });
    if (pageToken) q.set("pageToken", pageToken);
    const page = await call<TaskListsPage>(`${TASKS}/users/@me/lists?${q}`);
    out.push(...(page.items ?? []));
    if (!page.nextPageToken) return out;
    pageToken = page.nextPageToken;
  }
}

export interface TasksPage {
  items?: GTask[];
  nextPageToken?: string;
}

export async function listTasks(listId: string, opts: {
  updatedMin?: string;
  pageToken?: string;
}): Promise<TasksPage> {
  const q = new URLSearchParams({
    maxResults: "100",
    showCompleted: "true",
    showHidden: "true",
    showDeleted: "true",
  });
  if (opts.updatedMin) q.set("updatedMin", opts.updatedMin);
  if (opts.pageToken) q.set("pageToken", opts.pageToken);
  return call<TasksPage>(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks?${q}`);
}

export const insertTask = (listId: string, t: GTask) =>
  call<GTask>(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks`, {
    method: "POST",
    body: JSON.stringify(t),
  });

export const patchTask = (listId: string, id: string, t: GTask) =>
  call<GTask>(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(t),
  });

export const deleteTask = (listId: string, id: string) =>
  call<void>(`${TASKS}/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
