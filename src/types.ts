export type ItemType = "event" | "task";
export type Repeat = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type StyleId = "3a" | "2a" | "2b";
export type ViewId = "month" | "week" | "day";
export type Filter = "all" | "events" | "tasks";
export type SyncStatus = "disconnected" | "syncing" | "synced" | "offline";

export interface Item {
  id: string;
  /** YYYY-MM-DD (first occurrence for repeating items) */
  date: string;
  title: string;
  /** "HH:MM" 24h, empty string = all-day */
  time: string;
  timeEnd?: string;
  type: ItemType;
  done: boolean;
  /** palette index 0..5 */
  color: number;
  repeat?: Repeat;
  /** last occurrence date YYYY-MM-DD, inclusive (RRULE UNTIL) */
  repeatUntil?: string;
  /** total number of occurrences (RRULE COUNT) */
  repeatCount?: number;
  /** every N days/weeks/months/years (RRULE INTERVAL) */
  repeatInterval?: number;
  /** weekly only: weekdays 0=Sun..6=Sat (RRULE BYDAY) */
  repeatByDay?: number[];
  location?: string;
  desc?: string;
  /** ms epoch of last local edit — used for last-write-wins sync */
  updatedAt: number;
  /** remote binding (Google Calendar event id or Google Tasks task id) */
  googleId?: string;
  googleKind?: "event" | "task";
  /** Google calendar id the event lives on (absent = primary) */
  calendarId?: string;
  /** Google Tasks list id the task lives on (absent = @default) */
  taskListId?: string;
  /** synced from a calendar we cannot write to (holidays, birthdays, …) */
  readOnly?: boolean;
  /** local change not yet pushed */
  dirty?: boolean;
  /** tombstone awaiting remote delete */
  deleted?: boolean;
}

export interface FormState {
  id: string | null;
  title: string;
  time: string;
  timeEnd: string;
  type: ItemType;
  color: number;
  repeat: Repeat;
  location: string;
  desc: string;
}

export interface Settings {
  style: StyleId;
  dark: boolean;
  alwaysOnTop: boolean;
  autostart: boolean;
  weekStart: "sun" | "mon";
  hour12: boolean;
  accent: string;
  googleClientId: string;
  /** Google issues a "client secret" even for Desktop-app PKCE clients and
   *  requires it at the token endpoint. Not actually confidential for
   *  installed apps (see Google OAuth docs). */
  googleClientSecret: string;
}

export interface SyncMeta {
  /** legacy single-calendar token (pre-v2), superseded by calSyncTokens */
  eventsSyncToken?: string;
  /** incremental sync token per calendar id */
  calSyncTokens?: Record<string, string>;
  tasksUpdatedMin?: string;
  connected: boolean;
  email?: string;
  /** bumped when the sync data model changes and a full re-pull is needed */
  schemaV?: number;
}

export interface PersistedData {
  items: Item[];
  settings: Settings;
  sync: SyncMeta;
}

export const DEFAULT_SETTINGS: Settings = {
  style: "3a",
  dark: false,
  alwaysOnTop: true,
  autostart: false,
  weekStart: "sun",
  hour12: true,
  accent: "#E8823E",
  googleClientId: "",
  googleClientSecret: "",
};
