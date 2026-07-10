/**
 * Bridge to the Tauri shell with a browser fallback (plain `npm run dev` in a
 * browser keeps working with localStorage persistence and no window/tray ops).
 */
import type { PersistedData } from "../types";

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_KEY = "calendar-widget-data-v1";

export async function loadData(): Promise<PersistedData | null> {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    // strip a possible UTF-8 BOM (e.g. if the file was edited externally)
    const raw = (await invoke<string>("load_data")).replace(/^﻿/, "");
    return raw && raw !== "null" ? (JSON.parse(raw) as PersistedData) : null;
  }
  const raw = localStorage.getItem(LS_KEY);
  return raw ? (JSON.parse(raw) as PersistedData) : null;
}

export async function saveData(data: PersistedData): Promise<void> {
  const json = JSON.stringify(data);
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("save_data", { json });
  } else {
    localStorage.setItem(LS_KEY, json);
  }
}

export async function showMainWindow(): Promise<void> {
  if (!isTauri()) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("show_main_window");
}

export async function setAlwaysOnTop(on: boolean): Promise<void> {
  if (!isTauri()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().setAlwaysOnTop(on);
}

export async function resizeWindow(w: number, h: number): Promise<void> {
  if (!isTauri()) return;
  const { getCurrentWindow, LogicalSize } = await import("@tauri-apps/api/window");
  await getCurrentWindow().setSize(new LogicalSize(w, h));
}

export async function setAutostart(on: boolean): Promise<void> {
  if (!isTauri()) return;
  const auto = await import("@tauri-apps/plugin-autostart");
  if (on) await auto.enable();
  else await auto.disable();
}

export async function notify(title: string, body: string): Promise<void> {
  if (!isTauri()) {
    if ("Notification" in window && Notification.permission === "granted")
      new Notification(title, { body });
    return;
  }
  const n = await import("@tauri-apps/plugin-notification");
  let granted = await n.isPermissionGranted();
  if (!granted) granted = (await n.requestPermission()) === "granted";
  if (granted) n.sendNotification({ title, body });
}

/** fetch that bypasses webview CORS inside Tauri (needed for Google APIs). */
export async function httpFetch(
  input: string,
  init?: RequestInit
): Promise<Response> {
  if (isTauri()) {
    const { fetch: tFetch } = await import("@tauri-apps/plugin-http");
    return tFetch(input, init);
  }
  return fetch(input, init);
}

export async function secretSet(key: string, value: string): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem("secret:" + key, value);
    return;
  }
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("secret_set", { key, value });
}

export async function secretGet(key: string): Promise<string | null> {
  if (!isTauri()) return localStorage.getItem("secret:" + key);
  const { invoke } = await import("@tauri-apps/api/core");
  return await invoke<string | null>("secret_get", { key });
}

export async function secretDelete(key: string): Promise<void> {
  if (!isTauri()) {
    localStorage.removeItem("secret:" + key);
    return;
  }
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("secret_delete", { key });
}

/** Appends a line to widget.log (visible error trail in release builds). */
export async function logLine(line: string): Promise<void> {
  console.warn("[widget]", line);
  if (!isTauri()) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("log_line", { line });
  } catch {
    /* logging must never throw */
  }
}

export async function oauthAuthorize(
  authUrl: string
): Promise<{ code: string; state: string; redirect_uri: string }> {
  if (!isTauri()) throw new Error("Google sign-in requires the desktop app");
  const { invoke } = await import("@tauri-apps/api/core");
  return await invoke("oauth_authorize", { authUrl });
}
